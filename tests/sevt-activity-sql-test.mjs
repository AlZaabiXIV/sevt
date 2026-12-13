import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";

const { PGlite } = await import(pathToFileURL(process.env.SEVT_ACTIVITY_PGLITE));
const db = new PGlite();
const owner = "11111111-1111-4111-8111-111111111111";
const viewer = "22222222-2222-4222-8222-222222222222";
const visitor = "33333333-3333-4333-8333-333333333333";
const tab = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";

async function as(role, account) {
  await db.exec("reset role");
  await db.query("select set_config('request.jwt.claim.sub',$1,false)", [account ?? ""]);
  await db.exec("set role " + role);
}
async function sql(query, parameters = []) {
  return (await db.query(query, parameters)).rows;
}
function activity(page, media = null, playback = "idle", position = null, duration = null) {
  return sql("select public.sevt_activity_record($1,$2,$3,$4,$5,$6)", [tab, page, media, playback, position, duration]);
}
async function snapshot() {
  return (await sql("select public.sevt_activity_snapshot() as data"))[0].data;
}

try {
  await db.exec(`
    create role anon; create role authenticated; create role service_role;
    create schema auth;
    create table auth.users (id uuid primary key);
    create function auth.uid() returns uuid language sql stable as
      $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
    create table public.profiles (id uuid primary key references auth.users(id), username text unique);
    grant usage on schema auth to anon, authenticated;
  `);
  for (const [id, username] of [[owner,"owner"],[viewer,"developer"],[visitor,"visitor"]]) {
    await sql("insert into auth.users values ($1)", [id]);
    await sql("insert into public.profiles values ($1,$2)", [id, username]);
  }
  await db.exec(await readFile(new URL("../supabase/migrations/0027_activity_dashboard.sql", import.meta.url), "utf8"));
  await sql("insert into public.sevt_activity_access (owner_id) values ($1)",[owner]);

  await as("anon");
  await assert.rejects(snapshot(), { code: "42501" });
  await assert.rejects(activity("gps"), { code: "42501" });
  await as("authenticated", visitor);
  await activity("gps");
  await assert.rejects(snapshot(), { code: "42501" });
  await assert.rejects(sql("select * from public.sevt_activity_sessions"), { code: "42501" });
  await assert.rejects(sql("select public.sevt_activity_configure('visitor',true)"), { code: "42501" });
  console.log("PASS roles default off; anonymous and ordinary accounts cannot read or assign");

  await as("authenticated", owner);
  await assert.rejects(sql("select public.sevt_activity_configure('missing',true)"), { code: "22023" });
  await sql("select public.sevt_activity_configure('developer',true)");
  await assert.rejects(snapshot(), { code: "42501" });
  await as("authenticated", viewer);
  assert.deepEqual((await snapshot()).active, []);
  const permissions = (await sql("select public.sevt_activity_access_status() as data"))[0].data;
  assert.equal(permissions.username, "developer");
  assert.equal(permissions.manager, false);
  console.log("PASS owner assigns an exact username and only that account receives data");

  await as("authenticated", visitor);
  await assert.rejects(activity("https://external.example"), { code: "22023" });
  await activity("plexla","Example film","playing",122,600);
  await activity("gps"); // Rate limiting rejects a second write within one second.
  await as("authenticated", viewer);
  let data = await snapshot();
  assert.equal(data.active[0].user_id, visitor);
  assert.equal(data.active[0].username, "visitor");
  assert.equal(data.active[0].position_seconds, 122);
  assert.equal(data.active[0].media, "Example film");
  assert.equal(data.recent.length, 1);
  await db.exec("reset role; update public.sevt_activity_sessions set seen_at = seen_at - interval '3 seconds'");
  await as("authenticated", visitor);
  await activity("gps");
  await as("authenticated", viewer);
  data = await snapshot();
  assert.equal(data.active[0].page, "gps");
  assert.equal(data.active[0].media, null);
  assert.deepEqual(data.recent.map(row => row.page), ["gps","plexla"]);
  console.log("PASS live position, GPS transitions, ordered history and write rate limit");

  await as("authenticated", owner);
  await sql("select public.sevt_activity_configure('owner',false)");
  await as("authenticated", viewer);
  await assert.rejects(snapshot(), { code: "42501" });
  await as("authenticated", visitor);
  await activity("home");
  await as("authenticated", owner);
  data = await snapshot();
  assert.equal(data.capture, false);
  assert.deepEqual(data.active, []);
  assert.equal(data.recent.length, 2);
  console.log("PASS assignment revokes former viewer and disabling clears live sessions");

  await db.exec("reset role");
  await db.exec(await readFile(new URL("../supabase/migrations/0028_developer_activity_sessions.sql", import.meta.url), "utf8"));
  await db.exec(await readFile(new URL("../supabase/migrations/0029_plexla_library_visibility.sql", import.meta.url), "utf8"));
  await db.exec(await readFile(new URL("../supabase/migrations/0030_sevt_announcements.sql", import.meta.url), "utf8"));
  await db.exec(await readFile(new URL("../supabase/migrations/0031_sevt_profile_details.sql", import.meta.url), "utf8"));
  await sql("insert into public.sevt_developer_tokens(account_id,token_hash) values ($1,sha256(convert_to('test-token','UTF8')))", [owner]);
  await as("authenticated", owner);
  assert.equal((await sql("select public.sevt_activity_access_status() as access"))[0].access, null);
  await assert.rejects(snapshot(), { code: "42501" });
  await assert.rejects(sql("select public.sevt_activity_snapshot_internal()"), { code: "42501" });
  await assert.rejects(sql("select public.sevt_activity_configure('owner',true)"), { code: "42501" });
  assert.equal((await sql("select public.sevt_developer_unlock('wrong') as session"))[0].session, null);
  const unlock = (await sql("select public.sevt_developer_unlock('test-token') as session"))[0].session;
  assert.ok(unlock.session);
  const visibility = async () => (await sql("select public.sevt_plexla_library_visibility() as config"))[0].config;
  const setVisibility = (key, hidden) => sql("select public.sevt_plexla_set_library_visibility($1,$2)", [key, hidden]);
  assert.deepEqual(await visibility(), { hidden: [], can_manage: false });
  await assert.rejects(setVisibility("17", true), { code: "42501" });
  await sql("select set_config('request.headers',$1,false)", [JSON.stringify({ "x-sevt-developer-session": unlock.session })]);
  assert.equal((await sql("select public.sevt_activity_access_status() as access"))[0].access.viewer, true);
  assert.equal((await snapshot()).capture, false);
  await assert.rejects(setVisibility("bad", true), { code: "22023" });
  await setVisibility("17", true);
  await setVisibility("17", true);
  assert.deepEqual(await visibility(), { hidden: ["17"], can_manage: true });
  await as("authenticated", visitor);
  assert.deepEqual(await visibility(), { hidden: ["17"], can_manage: false });
  await assert.rejects(setVisibility("17", false), { code: "42501" });
  await assert.rejects(sql("select * from public.sevt_plexla_hidden_libraries"), { code: "42501" });
  await as("anon");
  await assert.rejects(visibility(), { code: "42501" });
  await as("authenticated", owner);
  await setVisibility("17", false);
  assert.deepEqual(await visibility(), { hidden: [], can_manage: true });
  console.log("PASS library visibility is reversible and server-enforced");
  const publish = (audience, start, end) => sql(
    "select public.sevt_announcements_publish($1,'notice','Fixture','rtl',now()+$2::interval,now()+$3::interval)", [audience,start,end]);
  const notices = async audience => (await sql("select public.sevt_announcements_active($1) as announcements",[audience]))[0].announcements;
  await publish("plexla","-1 minute","1 hour");
  await publish("all","1 hour","2 hours");
  await assert.rejects(publish("all","-2 hours","-1 hour"), {code:"22023"});
  await as("authenticated", visitor);
  await assert.rejects(publish("all","0 hours","1 hour"), {code:"42501"});
  await as("anon");
  await assert.rejects(publish("all","0 hours","1 hour"), {code:"42501"});
  assert.deepEqual(await notices("sevt"),[]);
  const [notice] = await notices("plexla");
  assert.equal(notice.message,"Fixture");
  assert.equal(notice.direction,"rtl");
  await assert.rejects(sql("select * from public.sevt_announcements"), {code:"42501"});
  await as("authenticated", owner);
  console.log("PASS announcements enforce publisher roles, audiences and schedule windows");
  await db.exec("reset role");
  await db.exec(await readFile(new URL("../supabase/migrations/0032_sevt_announcement_management.sql", import.meta.url), "utf8"));
  await as("authenticated",owner);
  const announcementList = async () => (await sql("select public.sevt_announcements_list() as list"))[0].list;
  const saveNotice = async (id,direction) => (await sql(
    "select public.sevt_announcements_save($1,'Named fixture','sevt','Updated text',$2,now()-interval '1 min',now()+interval '1 hour') as id",[id,direction]))[0].id;
  assert.equal((await announcementList()).find(row=>row.audience==="plexla").title,"Fixture");
  const managedId = await saveNotice(null,"ltr");
  await saveNotice(managedId,"rtl");
  assert.equal((await notices("sevt"))[0].direction,"rtl");
  await sql("select public.sevt_announcements_remove($1,false)",[managedId]);
  assert.deepEqual(await notices("sevt"),[]);
  assert.ok((await announcementList()).find(row=>row.id===managedId).stopped_at);
  await sql("select public.sevt_announcements_remove($1,true)",[managedId]);
  assert.ok(!(await announcementList()).some(row=>row.id===managedId));
  await as("authenticated",visitor);
  await assert.rejects(announcementList(), {code:"42501"});
  await assert.rejects(saveNotice(null,"ltr"), {code:"42501"});
  await as("authenticated",owner);
  console.log("PASS existing announcements migrate and named notices can be edited, stopped and deleted");
  await db.exec("reset role");
  await db.exec(await readFile(new URL("../supabase/migrations/0033_sevt_announcement_presentation.sql", import.meta.url), "utf8"));
  await as("authenticated",owner);
  const colorNotice = async style => (await sql(
    "select public.sevt_announcements_color_save(null,'Color fixture','all','Two words','ltr',now()-interval '1 min',now()+interval '1 hour',$1) as id",
    [JSON.stringify(style)]))[0].id;
  await assert.rejects(colorNotice({mode:"solid",color:"url(fake)"}), {code:"22023"});
  await assert.rejects(colorNotice({mode:"default",size:100}), {code:"22023"});
  const colorId = await colorNotice({mode:"words",words:{"0":"#00ffaa"},font:"serif",size:36,bold:true});
  assert.deepEqual((await notices("sevt"))[0].presentation,
    {mode:"words",words:{"0":"#00ffaa"},font:"serif",size:36,bold:true});
  const claimNotice = async (audience, presentSince) => (await sql(
    "select public.sevt_announcements_claim($1,$2,now()+$3::interval) as claimed",[colorId,audience,presentSince]))[0].claimed;
  await as("anon");
  await assert.rejects(claimNotice("sevt","-1 minute"),{code:"42501"});
  await as("authenticated",visitor);
  assert.equal(await claimNotice("sevt","0 seconds"),false);
  assert.equal(await claimNotice("sevt","-1 minute"),true);
  assert.equal(await claimNotice("plexla","-1 minute"),false);
  await as("authenticated",owner);
  assert.equal(await claimNotice("plexla","-1 minute"),true);
  console.log("PASS validated styling, guest and late-arrival exclusions, and account-wide deduplication");
  await db.exec("reset role");
  await db.exec(await readFile(new URL("../supabase/migrations/0034_sevt_announcement_word_formatting.sql", import.meta.url), "utf8"));
  await as("authenticated",owner);
  await assert.rejects(colorNotice({mode:"default",wordFormats:{"0":{size:90}}}), {code:"22023"});
  await assert.rejects(colorNotice({mode:"default",wordFormats:{"0":{italic:"yes"}}}), {code:"22023"});
  const wordFormats = {"0":{bold:true,italic:true,size:42},"1":{underline:true,size:16,font:"amiri"}};
  await assert.rejects(colorNotice({mode:"default",wordFormats:{"0":{font:"bogus"}}}), {code:"22023"});
  await colorNotice({mode:"rainbow",font:"noto-sans-arabic",wordFormats});
  const formatted = (await notices("sevt")).find(row=>row.presentation.wordFormats);
  assert.deepEqual(formatted.presentation.wordFormats,wordFormats);
  assert.equal(formatted.presentation.font,"noto-sans-arabic");
  await as("authenticated", visitor);
  await assert.rejects(colorNotice({mode:"rainbow",wordFormats}), {code:"42501"});
  await as("authenticated",owner);
  console.log("PASS per-word format and size validation and public rendering data");
  await db.exec("reset role");
  await db.exec(await readFile(new URL("../supabase/migrations/0035_sevt_announcement_selection_formatting.sql", import.meta.url), "utf8"));
  await as("authenticated",owner);
  const titleRuns = [{start:0,end:4,bold:true}];
  const messageRuns = [{start:0,end:3,italic:true},{start:4,end:9,underline:true,size:32}];
  await colorNotice({mode:"rainbow",titleRuns,messageRuns});
  const inline = (await notices("sevt")).find(row=>row.presentation.messageRuns?.length);
  assert.deepEqual(inline.presentation.messageRuns,messageRuns);
  await assert.rejects(colorNotice({mode:"default",messageRuns:[{start:2,end:4,bold:true},{start:3,end:6,italic:true}]}),{code:"22023"});
  await sql("select public.sevt_announcements_toggle(false)");
  assert.equal(await sql("select public.sevt_announcements_enabled() as enabled").then(rows=>rows[0].enabled),false);
  assert.deepEqual(await notices("sevt"),[]);
  await as("authenticated",visitor);
  await assert.rejects(sql("select public.sevt_announcements_toggle(true)"),{code:"42501"});
  await as("authenticated",owner);
  await sql("select public.sevt_announcements_toggle(true)");
  assert.ok((await notices("sevt")).some(row=>row.id===inline.id));
  console.log("PASS inline styles persist and disabling announcements hides delivery without deleting records");
  const profile = async () => (await sql("select public.sevt_profile_details_get() as details"))[0].details;
  const saveProfile = (name) => sql("select public.sevt_profile_details_save($1,'姓','Engineer','Books')",[name]);
  assert.equal(await profile(),null);
  await saveProfile("Example");
  assert.equal((await profile()).first_name,"Example");
  await assert.rejects(saveProfile("x".repeat(81)), {code:"23514"});
  await as("authenticated",visitor);
  assert.equal(await profile(),null);
  await saveProfile("Second account");
  await assert.rejects(sql("select * from public.sevt_profile_details"), {code:"42501"});
  await as("anon");
  await assert.rejects(profile(), {code:"42501"});
  await as("authenticated",owner);
  assert.equal((await profile()).first_name,"Example");
  await saveProfile("");
  assert.equal((await profile()).first_name,null);
  console.log("PASS optional profile fields are private, validated and clearable");
  await as("authenticated", visitor);
  await assert.rejects(snapshot(), { code: "42501" });
  await as("authenticated", owner);
  await sql("select public.sevt_developer_lock()");
  await assert.rejects(snapshot(), { code: "42501" });
  for (let i=0; i<8; i++) {
    assert.equal((await sql("select public.sevt_developer_unlock('wrong') as session"))[0].session, null);
  }
  assert.equal((await sql("select public.sevt_developer_unlock('test-token') as session"))[0].session, null);
  console.log("PASS developer token, role and session enforcement, sign-out and retry limit");
  await db.exec("reset role");
  await db.exec(await readFile(new URL("../supabase/migrations/0036_sevt_github_developer_access.sql", import.meta.url), "utf8"));
  await as("authenticated", owner);
  await assert.rejects(sql("select public.sevt_github_developer_session($1)", [owner]), {code:"42501"});
  await db.exec("reset role; set role service_role");
  for (let attempt=1; attempt<=9; attempt++) {
    assert.equal((await sql("select public.sevt_github_developer_attempt($1) as allowed", [owner]))[0].allowed,attempt<=8);
  }
  assert.equal((await sql("select public.sevt_github_developer_session($1) as unlocked", [visitor]))[0].unlocked,null);
  assert.ok((await sql("select public.sevt_github_developer_session($1) as unlocked", [owner]))[0].unlocked.session);
  console.log("PASS GitHub session permissions, owner restriction and attempt limit");
} finally { await db.close(); }
