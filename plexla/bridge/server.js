// PLEXLA Bridge v2 — authenticated proxy between SEVT users and one designated Plex server.
// Node >= 18, zero dependencies.
//
// Security model:
//  - The Plex administrator token is held only in this process (env/token.txt).
//  - Every request except OPTIONS must carry a valid Supabase access token.
//  - The Supabase token is verified server-side with the project's anon key.
//  - Only an allowlist of read-only media endpoints is proxied.
//  - The browser never receives the Plex token or an arbitrary upstream URL.
//
// Required environment:
//  PLEX_URL             e.g. http://192.168.0.165:32400
//  PLEX_TOKEN           administrator token (or token.txt beside this file)
//  SUPABASE_URL         https://<project>.supabase.co
//  SUPABASE_ANON        public anon key (used to verify user JWTs)
//  SEVT_ORIGIN          https://alzaabixiv.github.io
// Optional:
//  PORT                 default 4000
//  MEDIA_ACCESS         "all" (default) or comma-separated SEVT user UUIDs
//  AUTH_CACHE_MS        default 60000

const http = require("http");
const https = require("https");
const fs = require("fs");
const path = require("path");
const { URL } = require("url");

const PORT = process.env.PORT ? parseInt(process.env.PORT, 10) : 4000;
const PLEX_URL = process.env.PLEX_URL || "http://192.168.0.165:32400";
const SUPABASE_URL = (process.env.SUPABASE_URL || "").replace(/\/+$/, "");
const SUPABASE_ANON = process.env.SUPABASE_ANON || "";
const SEVT_ORIGIN = process.env.SEVT_ORIGIN || "https://alzaabixiv.github.io";
const MEDIA_ACCESS = (process.env.MEDIA_ACCESS || "all").trim();
const AUTH_CACHE_MS = parseInt(process.env.AUTH_CACHE_MS || "60000", 10);

function readToken() {
  if (process.env.PLEX_TOKEN) return process.env.PLEX_TOKEN.trim();
  try { return fs.readFileSync(path.join(__dirname, "token.txt"), "utf8").trim(); } catch (e) { return ""; }
}
const PLEX_TOKEN = readToken();

function cors(origin) {
  // Only the approved SEVT origin is reflected. Unknown origins get no CORS grant.
  const allowed = origin === SEVT_ORIGIN || /^https?:\/\/localhost(:\d+)?$/.test(origin || "") || /^https?:\/\/127\.0\.0\.1(:\d+)?$/.test(origin || "");
  return {
    "Access-Control-Allow-Origin": allowed ? origin : SEVT_ORIGIN,
    "Access-Control-Allow-Methods": "GET, OPTIONS",
    "Access-Control-Allow-Headers": "Authorization, Accept, Range, Content-Type",
    "Access-Control-Expose-Headers": "Content-Length, Content-Range, Content-Type, Accept-Ranges",
    "Vary": "Origin"
  };
}
function send(res, status, headers, body) { res.writeHead(status, headers); res.end(body); }

const authCache = new Map(); // token hash -> { at, user }
function tokenHash(t) { let h = 0; for (let i = 0; i < t.length; i++) h = (h * 31 + t.charCodeAt(i)) | 0; return String(h) + ":" + t.length; }

function verifySupabase(token) {
  if (!token || !SUPABASE_URL || !SUPABASE_ANON) return Promise.resolve(null);
  const k = tokenHash(token), hit = authCache.get(k);
  if (hit && Date.now() - hit.at < AUTH_CACHE_MS) return Promise.resolve(hit.user);
  return new Promise((resolve) => {
    const u = new URL(SUPABASE_URL + "/auth/v1/user");
    const lib = u.protocol === "https:" ? https : http;
    const req = lib.request(u, { method: "GET", headers: { apikey: SUPABASE_ANON, Authorization: "Bearer " + token } }, (up) => {
      let b = ""; up.on("data", (c) => b += c); up.on("end", () => {
        if (up.statusCode !== 200) return resolve(null);
        try { const j = JSON.parse(b); if (!j.id) return resolve(null); authCache.set(k, { at: Date.now(), user: j }); resolve(j); }
        catch (e) { resolve(null); }
      });
    });
    req.on("error", () => resolve(null));
    req.setTimeout(6000, () => { req.destroy(); resolve(null); });
    req.end();
  });
}

function userAllowed(user) {
  if (!user || !user.id) return false;
  if (MEDIA_ACCESS === "all" || MEDIA_ACCESS === "") return true;
  return MEDIA_ACCESS.split(",").map((s) => s.trim()).filter(Boolean).indexOf(user.id) !== -1;
}

// Read-only media allowlist. Anything not matched is rejected.
const ALLOWED = [
  /^\/library\/sections\/?$/,
  /^\/library\/sections\/\d+\/all$/,
  /^\/library\/sections\/\d+\/recentlyAdded$/,
  /^\/library\/metadata\/\d+(\/children)?$/,
  /^\/library\/metadata\/\d+\/(thumb|art)\/\d+$/,
  /^\/library\/metadata\/\d+\/thumb\/?$/,
  /^\/library\/metadata\/\d+\/art\/?$/,
  /^\/library\/onDeck$/,
  /^\/library\/recentlyAdded$/,
  /^\/hubs\/search$/,
  /^\/library\/parts\/[\w.-]+\/[\w.-]+$/,
  /^\/library\/streams\/\d+$/,
  /^\/video\/:\/transcode\/[\w./-]+$/,
  /^\/photo\/:\/transcode\/[\w./-]+$/,
  /^\/:/,
  /^\/identity$/
];
function pathAllowed(p) {
  if (p === "/identity") return true;
  return ALLOWED.some((r) => r.test(p));
}

function plexHealth() {
  return new Promise((resolve) => {
    if (!PLEX_TOKEN) return resolve({ ok: false, upstream: "unconfigured", latencyMs: null });
    const t0 = Date.now();
    const u = new URL("/identity", PLEX_URL + "/");
    const lib = u.protocol === "https:" ? https : http;
    const req = lib.request(u, { method: "GET", headers: { "X-Plex-Token": PLEX_TOKEN, Accept: "application/json" } }, (up) => {
      up.resume();
      up.on("end", () => resolve({ ok: up.statusCode === 200, upstream: up.statusCode === 200 ? "online" : "offline", latencyMs: Date.now() - t0 }));
    });
    req.on("error", () => resolve({ ok: false, upstream: "offline", latencyMs: Date.now() - t0 }));
    req.setTimeout(4000, () => { req.destroy(); resolve({ ok: false, upstream: "offline", latencyMs: Date.now() - t0 }); });
    req.end();
  });
}

function proxy(req, res, plexPath, origin) {
  const target = new URL(plexPath, PLEX_URL + "/");
  const lib = target.protocol === "https:" ? https : http;
  const headers = { ...req.headers, host: target.host, accept: req.headers.accept || "application/json" };
  headers["X-Plex-Token"] = PLEX_TOKEN;
  delete headers["authorization"];
  delete headers["origin"]; delete headers["referer"];
  delete headers["x-plex-token"];
  const upstream = lib.request(target, { method: "GET", headers }, (up) => {
    const h = { ...cors(origin) };
    for (const k of ["content-type", "content-length", "content-range", "accept-ranges", "content-disposition"]) if (up.headers[k]) h[k] = up.headers[k];
    for (const k of Object.keys(up.headers)) if (k.startsWith("x-plex-")) h[k] = up.headers[k];
    res.writeHead(up.statusCode || 200, h);
    up.pipe(res);
  });
  upstream.on("error", () => { if (!res.headersSent) send(res, 502, { ...cors(origin), "Content-Type": "application/json" }, JSON.stringify({ error: "upstream unreachable" })); else res.end(); });
  req.pipe(upstream);
}

const server = http.createServer(async (req, res) => {
  const origin = req.headers.origin || "";
  if (req.method === "OPTIONS") return send(res, 204, cors(origin), "");

  let p = req.url.split("?")[0] || "/";
  if (p.indexOf("/plex") === 0) p = p.slice(5) || "/";

  // Health is authenticated too; it reports actual upstream status, never the token.
  if (p === "/health") {
    const auth = req.headers.authorization || "";
    const token = auth.indexOf("Bearer ") === 0 ? auth.slice(7) : "";
    const user = await verifySupabase(token);
    if (!user) return send(res, 401, { ...cors(origin), "Content-Type": "application/json" }, JSON.stringify({ ok: false, error: "authentication required" }));
    if (!userAllowed(user)) return send(res, 403, { ...cors(origin), "Content-Type": "application/json" }, JSON.stringify({ ok: false, error: "not authorized" }));
    const h = await plexHealth();
    return send(res, 200, { ...cors(origin), "Content-Type": "application/json" }, JSON.stringify({ ok: h.ok, upstream: h.upstream, latencyMs: h.latencyMs, auth: "ok", bridge: "ok", at: Date.now() }));
  }

  if (req.method !== "GET") return send(res, 405, { ...cors(origin), "Content-Type": "application/json" }, JSON.stringify({ error: "method not allowed" }));

  const auth = req.headers.authorization || "";
  const token = auth.indexOf("Bearer ") === 0 ? auth.slice(7) : "";
  const user = await verifySupabase(token);
  if (!user) return send(res, 401, { ...cors(origin), "Content-Type": "application/json" }, JSON.stringify({ error: "authentication required" }));
  if (!userAllowed(user)) return send(res, 403, { ...cors(origin), "Content-Type": "application/json" }, JSON.stringify({ error: "not authorized" }));

  if (!pathAllowed(p)) return send(res, 403, { ...cors(origin), "Content-Type": "application/json" }, JSON.stringify({ error: "endpoint not permitted" }));
  return proxy(req, res, req.url.indexOf("/plex") === 0 ? req.url.slice(5) : req.url, origin);
});

server.listen(PORT, () => {
  console.log("[bridge] listening on :" + PORT);
  console.log("[bridge] plex token:", PLEX_TOKEN ? "set" : "MISSING");
  console.log("[bridge] supabase verification:", SUPABASE_URL && SUPABASE_ANON ? "configured" : "MISSING (all media requests will be rejected)");
  console.log("[bridge] origin:", SEVT_ORIGIN, "access:", MEDIA_ACCESS === "all" ? "all registered" : "allowlist");
});
