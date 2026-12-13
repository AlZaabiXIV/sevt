import { githubDeveloperAllowed, isFineGrainedToken } from "../supabase/functions/_shared/github-developer.mjs";
import { createHash, randomBytes } from "node:crypto";
import { readFile, mkdir, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { resolve, dirname, join } from "node:path";
import { pathToFileURL } from "node:url";

const dependency = process.env.SEVT_LOCAL_ACTIVITY_PGLITE;
const dataDir = process.env.SEVT_LOCAL_ACTIVITY_DATA;
const ownerName = process.env.SEVT_LOCAL_ACTIVITY_OWNER;
if (!dependency || !dataDir || !ownerName) {
  throw new Error("Set the local database path, PGlite module path and exact owner username.");
}
const { PGlite } = await import(pathToFileURL(resolve(dependency)));
const appConfig = await readFile(new URL("../website/src/main.js", import.meta.url), "utf8");
const authOrigin = appConfig.match(/var SUPABASE_URL = "(https:\/\/[a-z0-9]+\.supabase\.co)";/)?.[1];
const publicKey = appConfig.match(/var SUPABASE_ANON = "([a-zA-Z0-9._-]+)";/)?.[1];
if (!authOrigin || !publicKey) throw new Error("The existing SEVT sign-in configuration was not found.");

const origins = new Set(["http://localhost:8765", "http://127.0.0.1:8765"]);
const procedures = new Map([
  ["sevt_announcements_enabled", "select public.sevt_announcements_enabled() as result"],
  ["sevt_announcements_toggle", "select public.sevt_announcements_toggle($1) as result"],
  ["sevt_announcements_claim", "select public.sevt_announcements_claim($1,$2,$3) as result"],
  ["sevt_announcements_color_save", "select public.sevt_announcements_color_save($1,$2,$3,$4,$5,$6,$7,$8) as result"],
  ["sevt_announcements_list", "select public.sevt_announcements_list() as result"],
  ["sevt_announcements_save", "select public.sevt_announcements_save($1,$2,$3,$4,$5,$6,$7) as result"],
  ["sevt_announcements_remove", "select public.sevt_announcements_remove($1,$2) is null as result"],
  ["sevt_profile_details_get", "select public.sevt_profile_details_get() as result"],
  ["sevt_profile_details_save", "select public.sevt_profile_details_save($1,$2,$3,$4) as result"],
  ["sevt_announcements_active", "select public.sevt_announcements_active($1) as result"],
  ["sevt_announcements_publish", "select public.sevt_announcements_publish($1,$2,$3,$4,$5,$6) as result"],
  ["sevt_activity_access_status", "select public.sevt_activity_access_status() as result"],
  ["sevt_activity_snapshot", "select public.sevt_activity_snapshot() as result"],
  ["sevt_activity_configure", "select public.sevt_activity_configure($1,$2) as result"],
  ["sevt_activity_record", "select public.sevt_activity_record($1,$2,$3,$4,$5,$6) as result"],
  ["sevt_developer_unlock", "select public.sevt_developer_unlock($1) as result"],
  ["sevt_developer_lock", "select public.sevt_developer_lock() as result"],
  ["sevt_plexla_library_visibility", "select public.sevt_plexla_library_visibility() as result"],
  ["sevt_plexla_set_library_visibility", "select public.sevt_plexla_set_library_visibility($1,$2) as result"],
]);
await mkdir(dataDir, { recursive: true });
const db = new PGlite(dataDir);
if (!(await db.query("select to_regclass('public.sevt_activity_access') as installed")).rows[0].installed) {
  await db.exec(`
    create role anon;
    create role authenticated;
    create schema auth;
    create table auth.users (id uuid primary key);
    create function auth.uid() returns uuid language sql stable as
      $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
    create table public.profiles (id uuid primary key references auth.users(id), username text unique);
    grant usage on schema auth to anon, authenticated;
  `);
  await db.exec(await readFile(new URL("../supabase/migrations/0027_activity_dashboard.sql", import.meta.url), "utf8"));
}
if (!(await db.query("select to_regclass('public.sevt_developer_tokens') as installed")).rows[0].installed) {
  await db.exec(await readFile(new URL("../supabase/migrations/0028_developer_activity_sessions.sql", import.meta.url), "utf8"));
}
if (!(await db.query("select to_regclass('public.sevt_plexla_hidden_libraries') as installed")).rows[0].installed) {
  await db.exec(await readFile(new URL("../supabase/migrations/0029_plexla_library_visibility.sql", import.meta.url), "utf8"));
}
if (!(await db.query("select to_regclass('public.sevt_announcements') as installed")).rows[0].installed) {
  await db.exec(await readFile(new URL("../supabase/migrations/0030_sevt_announcements.sql", import.meta.url), "utf8"));
}
if (!(await db.query("select to_regclass('public.sevt_profile_details') as installed")).rows[0].installed) {
  await db.exec(await readFile(new URL("../supabase/migrations/0031_sevt_profile_details.sql", import.meta.url), "utf8"));
}
if (!(await db.query("select to_regprocedure('public.sevt_announcements_list()') as installed")).rows[0].installed) {
  await db.exec(await readFile(new URL("../supabase/migrations/0032_sevt_announcement_management.sql", import.meta.url), "utf8"));
}
if (!(await db.query("select to_regclass('public.sevt_announcement_views') as installed")).rows[0].installed) {
  await db.exec(await readFile(new URL("../supabase/migrations/0033_sevt_announcement_presentation.sql", import.meta.url), "utf8"));
}
if (!(await db.query("select to_regprocedure('public.sevt_announcements_color_save_internal(bigint,text,text,text,text,timestamptz,timestamptz,jsonb)') as installed")).rows[0].installed) {
  await db.exec(await readFile(new URL("../supabase/migrations/0034_sevt_announcement_word_formatting.sql", import.meta.url), "utf8"));
}
if (!(await db.query("select to_regprocedure('public.sevt_announcement_validate_runs(jsonb,integer)') as installed")).rows[0].installed) {
  await db.exec(await readFile(new URL("../supabase/migrations/0035_sevt_announcement_selection_formatting.sql", import.meta.url), "utf8"));
}
if (!(await db.query("select to_regprocedure('public.sevt_github_developer_session(uuid)') as installed")).rows[0].installed) {
  if (!(await db.query("select exists(select 1 from pg_roles where rolname='service_role') as installed")).rows[0].installed) {
    await db.exec("create role service_role");
  }
  await db.exec(await readFile(new URL("../supabase/migrations/0036_sevt_github_developer_access.sql", import.meta.url), "utf8"));
}
const tokenFile = join(dirname(dataDir), "developer-token.txt");
try {
  await writeFile(tokenFile, randomBytes(32).toString("base64url") + "\n", { flag: "wx", mode: 0o600 });
} catch (error) {
  if (error.code !== "EEXIST") throw error;
}
const ownerTokenHash = createHash("sha256").update((await readFile(tokenFile, "utf8")).trim()).digest();
await db.query(`insert into public.sevt_developer_tokens(account_id,token_hash)
  select owner_id,$1 from public.sevt_activity_access on conflict do nothing`, [ownerTokenHash]);

const authCache = new Map();
async function identify(token) {
  const key = createHash("sha256").update(token).digest("hex");
  const cached = authCache.get(key);
  if (cached && cached.until > Date.now()) return cached.account;
  const headers = { apikey: publicKey, Authorization: "Bearer " + token };
  const request = { headers, redirect: "error", signal: AbortSignal.timeout(6000) };
  const response = await fetch(authOrigin + "/auth/v1/user", request);
  if (!response.ok) return null;
  const { id } = await response.json();
  if (typeof id !== "string" || !/^[0-9a-f-]{36}$/i.test(id)) return null;
  const profileUrl = new URL("/rest/v1/profiles", authOrigin);
  profileUrl.searchParams.set("select", "id,username");
  profileUrl.searchParams.set("id", "eq." + id);
  const profileResponse = await fetch(profileUrl, request);
  if (!profileResponse.ok) return null;
  const [profile] = await profileResponse.json();
  if (!profile || profile.id !== id || !profile.username) return null;
  const account = { id, username: profile.username };
  authCache.set(key, { until: Date.now() + 20000, account });
  if (authCache.size > 32) authCache.delete(authCache.keys().next().value);
  return account;
}

function send(res, code, data) {
  res.writeHead(code, { "Content-Type": "application/json", "Cache-Control": "no-store" });
  res.end(JSON.stringify(data));
}

const server = createServer(async (req, res) => {
  const origin = req.headers.origin;
  try {
    if (req.method === "GET" && req.url === "/health" && !origin) {
      const { ready } = (await db.query("select exists(select from public.sevt_activity_access) as ready")).rows[0];
      return send(res, 200, { local: true, ownerAssigned: ready });
    }
    if (!origins.has(origin)) return send(res, 403, { message: "Loopback preview origin required." });
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Authorization, Content-Type, X-SEVT-Developer-Session");
    res.setHeader("Vary", "Origin");
    if (req.method === "OPTIONS") { res.writeHead(204).end(); return; }
    const name = req.url?.startsWith("/rpc/") && req.url.slice(5);
    if (req.method !== "POST" || (!procedures.has(name) && name !== "sevt_developer_github")) return send(res, 404, { message: "Unknown activity operation." });
    if (String(req.headers["content-type"]).split(";")[0] !== "application/json") return send(res, 415, { message: "JSON is required." });
    const token = req.headers.authorization?.match(/^Bearer ([^\s]+)$/i)?.[1];
    if (!token && name !== "sevt_announcements_active") return send(res, 401, { message: req.headers.authorization
      ? "The local service rejected the SEVT session format."
      : "The local service received no authorization header." });
    let body = "";
    const bodyLimit = name === "sevt_announcements_color_save" ? 65536 : 24576;
    for await (const chunk of req.setEncoding("utf8")) {
      body += chunk;
      if (body.length > bodyLimit) return send(res, 413, { message: "Activity request too large." });
    }
    const args = JSON.parse(body);
    if (name === "sevt_announcements_active") {
      const result = await db.query(procedures.get(name), [args.p_audience ?? null]);
      return send(res, 200, result.rows[0].result);
    }
    const account = await identify(token);
    if (!account) return send(res, 401, { message: "A verified SEVT profile is required." });
    if (name === "sevt_developer_github") {
      if (!isFineGrainedToken(args.token)) return send(res, 400, { message: "Enter a GitHub fine-grained token." });
      const attempt = (await db.query("select public.sevt_github_developer_attempt($1) as allowed", [account.id])).rows[0].allowed;
      if (!attempt) return send(res, 403, { message: "Owner access unavailable. If you retried repeatedly, wait five minutes." });
      if (!await githubDeveloperAllowed(args.token)) {
        return send(res, 403, { message: "GitHub did not confirm administrator access to AlZaabiXIV/sevt for this token." });
      }
      const session = (await db.query("select public.sevt_github_developer_session($1) as session", [account.id])).rows[0].session;
      return session ? send(res, 200, session) : send(res, 403, { message: "SEVT owner access required." });
    }

    const result = await db.transaction(async tx => {
      await tx.query("insert into auth.users values ($1) on conflict do nothing", [account.id]);
      await tx.query("insert into public.profiles values ($1,$2) on conflict (id) do update set username = excluded.username",
        [account.id, account.username]);
      if (account.username === ownerName) {
        await tx.query("insert into public.sevt_activity_access (owner_id,viewer_id,capture) values ($1,$1,true) on conflict do nothing",
          [account.id]);
        await tx.query(`insert into public.sevt_developer_tokens(account_id,token_hash)
          select owner_id,$1 from public.sevt_activity_access where owner_id=$2 on conflict do nothing`,
          [ownerTokenHash, account.id]);
      }
      await tx.query("select set_config('request.jwt.claim.sub',$1,true)", [account.id]);
      await tx.query("select set_config('request.headers',$1,true)", [JSON.stringify({
        "x-sevt-developer-session": req.headers["x-sevt-developer-session"] || ""
      })]);
      await tx.exec("set local role authenticated");
      let params = [];
      if (name === "sevt_announcements_toggle") params = [args.p_enabled];
      if (name === "sevt_announcements_claim") params = [args.p_id,args.p_audience,args.p_present_since];
      if (name === "sevt_announcements_color_save") params = [
        args.p_id ?? null,args.p_title,args.p_audience,args.p_message,args.p_direction,args.p_start,args.p_end,
        JSON.stringify(args.p_presentation ?? {})
      ];
      if (name === "sevt_announcements_save") params = [
        args.p_id ?? null, args.p_title, args.p_audience, args.p_message, args.p_direction, args.p_start, args.p_end
      ];
      if (name === "sevt_announcements_remove") params = [args.p_id, args.p_delete];
      if (name === "sevt_profile_details_save") params = [
        args.p_first_name, args.p_last_name, args.p_occupation, args.p_interests
      ];
      if (name === "sevt_announcements_publish") params = [
        args.p_audience, args.p_kind, args.p_message, args.p_direction, args.p_start, args.p_end
      ];
      if (name === "sevt_activity_record") params = [
        args.p_session, args.p_page, args.p_media ?? null, args.p_playback ?? "idle", args.p_position ?? null, args.p_duration ?? null
      ];
      if (name === "sevt_activity_configure") params = [args.p_username ?? null, args.p_capture ?? false];
      if (name === "sevt_developer_unlock") params = [args.p_token ?? null];
      if (name === "sevt_plexla_set_library_visibility") params = [args.p_section ?? null, args.p_hidden ?? null];
      return (await tx.query(procedures.get(name), params)).rows[0].result;
    });
    send(res, 200, result ?? null);
  } catch (error) {
    if (error.code === "42501") return send(res, 403, { message: "Activity access is required." });
    if (error.code === "22023") return send(res, 400, { message: error.message });
    if (error instanceof SyntaxError) return send(res, 400, { message: "Invalid JSON." });
    send(res, 503, { message: "The local activity service is unavailable." });
  }
});
server.listen(8766, "127.0.0.1", () => console.log("SEVT local activity service ready on 127.0.0.1:8766."));
