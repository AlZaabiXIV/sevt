#!/usr/bin/env node
// One-time, non-destructive import of the owner's genuine Plex viewing state into one
// explicitly authorized SEVT account. Run locally (never in the browser).
//
// Required environment (do not commit these values):
//   PLEX_URL=http://192.168.0.165:32400
//   PLEX_TOKEN=...
//   SUPABASE_URL=https://<project>.supabase.co
//   SUPABASE_SERVICE_KEY=...        (service-role key; server-side only)
//   SEVT_USER_ID=<auth user uuid>   (the owner's SEVT account)
// Optional:
//   PLEX_SERVER_ID=designated
//   DRY_RUN=1                       (preview only, no writes)
//
// Behaviour: reads movies (type=1) and episodes (type=4) from every library section,
// imports viewCount/viewOffset/duration, upserts on (user_id,server_id,rating_key),
// never deletes Plex data, and never writes to another user.
import process from "node:process";

const PLEX_URL = (process.env.PLEX_URL || "").replace(/\/+$/, "");
const PLEX_TOKEN = process.env.PLEX_TOKEN || "";
const SUPABASE_URL = (process.env.SUPABASE_URL || "").replace(/\/+$/, "");
const SERVICE = process.env.SUPABASE_SERVICE_KEY || "";
const USER_ID = process.env.SEVT_USER_ID || "";
const SERVER_ID = process.env.PLEX_SERVER_ID || "designated";
const DRY = process.env.DRY_RUN === "1";

if (!PLEX_URL || !PLEX_TOKEN || !SUPABASE_URL || !SERVICE || !USER_ID) {
  console.error("Missing required environment. See the header of this file.");
  process.exit(1);
}

async function plex(path) {
  const r = await fetch(PLEX_URL + path, { headers: { "X-Plex-Token": PLEX_TOKEN, Accept: "application/json" } });
  if (!r.ok) throw new Error("Plex " + path + " -> " + r.status);
  return r.json();
}
function arr(x) { return Array.isArray(x) ? x : []; }

async function main() {
  const sections = arr(((await plex("/library/sections")).MediaContainer || {}).Directory);
  const rows = [];
  for (const s of sections) {
    if (!["movie", "show"].includes(s.type)) continue;
    const type = s.type === "movie" ? 1 : 4;
    const items = arr(((await plex(`/library/sections/${s.key}/all?type=${type}`)).MediaContainer || {}).Metadata);
    for (const it of items) {
      if (!it.ratingKey) continue;
      const watched = Number(it.viewCount || 0) > 0 && !Number(it.viewOffset || 0);
      const pos = Number(it.viewOffset || 0);
      if (!watched && !pos) continue;
      rows.push({
        user_id: USER_ID, server_id: SERVER_ID, rating_key: String(it.ratingKey),
        media_type: it.type || (s.type === "movie" ? "movie" : "episode"),
        position_ms: watched ? 0 : pos,
        duration_ms: Number(it.duration || 0),
        watched,
        queued: false,
        last_played_at: it.lastViewedAt ? new Date(Number(it.lastViewedAt) * 1000).toISOString() : null,
        updated_at: new Date().toISOString(),
        rev: 1
      });
    }
  }
  console.log(`Found ${rows.length} stateful items across ${sections.length} sections.`);
  if (DRY) { console.log(JSON.stringify(rows.slice(0, 10), null, 2)); return; }
  let ok = 0;
  for (let i = 0; i < rows.length; i += 100) {
    const chunk = rows.slice(i, i + 100);
    const r = await fetch(SUPABASE_URL + "/rest/v1/media_state?on_conflict=user_id,server_id,rating_key", {
      method: "POST",
      headers: { apikey: SERVICE, Authorization: "Bearer " + SERVICE, "Content-Type": "application/json", Prefer: "resolution=merge-duplicates,return=minimal" },
      body: JSON.stringify(chunk)
    });
    if (!r.ok) throw new Error("Supabase upsert failed: " + r.status + " " + (await r.text()));
    ok += chunk.length;
    console.log(`Imported ${ok}/${rows.length}`);
  }
  console.log("Done. Original Plex history was not modified.");
}
main().catch((e) => { console.error(e); process.exit(1); });
