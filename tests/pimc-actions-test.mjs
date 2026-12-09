import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { runInNewContext } from "node:vm";

const read = (relative) => readFileSync(new URL(relative, import.meta.url), "utf8");
const phone = read("../website/src/phone-voice.js");
const parser = read("../website/src/plexla-pimc.js");
const launcher = read("../website/src/main.js");
const plexla = read("../website/apps/plexla.html");
const section = (text, from, to) => text.slice(text.indexOf(from), text.indexOf(to));

test("a GPS handoff waits for initial rendering and then runs exactly once", async () => {
  const effects = [];
  let pending = { payload: { id: "gps-intent", command: "open gps" }, rowId: "row", expires: Date.now() + 12000 };
  const context = {
    navigator: { userAgent: "Desktop" },
    location: { hash: "" },
    document: { hidden: false },
    ITDM: { ready: true, id: "same-pc" },
    currentUser: { id: "owner" },
    devicePref: "auto",
    fetch: async () => ({ ok: true, json: async () => [] }),
    window: { SevtPhoneVoice: { take: () => { const entry = pending; pending = null; return entry; } } },
    applyActiveProfile() {},
    switchView: (view) => effects.push(view),
    siniDockBuild() {}, siniConsumeResult() {}, siniHandsInit() {},
    uvrsExecute: (payload) => effects.push(payload.command)
  };
  context.initSupabase = async () => context.consumePhoneLauncherHandoff();
  runInNewContext(
    section(launcher, "  function consumePhoneLauncherHandoff()", "  function uvrsHandlePresence(") +
    section(launcher, "  var launcherViewReady", "  try { window.__sevtSyncInfo"), context
  );
  context.boot();
  await new Promise((resolve) => setImmediate(resolve));
  context.consumePhoneLauncherHandoff();
  assert.deepEqual(effects, ["home", "open gps"]);
});

test("allowlisted intents parse spoken time, compound filters, and ordered controls", () => {
  const { window } = { window: {} };
  runInNewContext(phone + parser, { window });
  const parse = (command) => JSON.parse(JSON.stringify(window.PlexlaPimc.parseSequence(command)));
  assert.deepEqual(parse("Go back five minutes"), [{ id: "player.seek", delta: -300 }]);
  assert.deepEqual(parse("Go to one hour and twenty minutes"), [{ id: "player.seek", seconds: 4800 }]);
  assert.deepEqual(parse("Pause and mute"), [{ id: "player.pause" }, { id: "player.mute", muted: true }]);
  assert.deepEqual(parse("Show unwatched science fiction movies in 4K from 2006"), [
    { id: "library.filter", filters: { year: "2006", genre: "Science Fiction", resolution: "4k", watched: "unwatched" } }
  ]);
  assert.deepEqual(parse("Show movies with Dolby Atmos"), [{ id: "library.filter", filters: { advanced: { atmos: true } } }]);
  assert.equal(parse("Pause and then delete all media"), null);
});

test("technical filters require actual metadata and matching audio and video on the same edition", () => {
  const window = {};
  runInNewContext(phone + parser, { window });
  const filter = window.PlexlaPimc.parse("Show movies released after 2020 with Dolby Atmos and HDR and an audience rating above 7.5").filters.advanced;
  const candidate = { year: 2022, audienceRating: 8, Media: [
    { Part: [{ Stream: [{ streamType: 2, displayTitle: "TrueHD 7.1 Atmos" }] }] },
    { videoDynamicRange: "HDR10", Part: [{ Stream: [{ streamType: 2, displayTitle: "AAC 5.1" }] }] }
  ] };
  assert.equal(window.PlexlaPimc.matchesAdvanced(candidate, filter, []), false);
  candidate.Media[0].videoDynamicRange = "HDR10";
  assert.equal(window.PlexlaPimc.matchesAdvanced(candidate, filter, []), true);
  assert.equal(window.PlexlaPimc.matchesAdvanced({ ...candidate, audienceRating: 7.5 }, filter, []), false);
});

test("player actions change actual playback properties and report fullscreen denial", async () => {
  class Video extends EventTarget {
    paused = true;
    muted = false;
    volume = 0.5;
    duration = 100;
    seekable = { length: 1, start: () => 0, end: () => 100 };
    time = 10;
    get currentTime() { return this.time; }
    set currentTime(value) { this.time = value; this.dispatchEvent(new Event("seeked")); }
  }
  const video = new Video();
  const player = { hidden: false, requestFullscreen: () => Promise.reject(new Error("Requires user gesture")) };
  const context = { $: (selector) => selector === "#video" ? video : player, current: {}, document: {},
    onUserSeek() {}, setTimeout, clearTimeout };
  runInNewContext(section(plexla, "  function pimcPlayerAction(", "  async function runPimcActions("), context);
  assert.ok((await context.pimcPlayerAction({ id: "player.seek", delta: 200 })).ok);
  assert.equal(video.currentTime, 100);
  assert.equal(video.paused, true);
  assert.ok((await context.pimcPlayerAction({ id: "player.volume", level: 40 })).ok);
  assert.equal(video.volume, 0.4);
  assert.ok((await context.pimcPlayerAction({ id: "player.mute", muted: true })).ok);
  assert.equal(video.muted, true);
  assert.equal((await context.pimcPlayerAction({ id: "player.fullscreen", mode: "enter" })).ok, false);
});

test("sorting uses the actual audience rating and deterministic secondary title order", () => {
  const context = {};
  runInNewContext(section(plexla, "  function sortLocal(", "  function fetchAllPages("), context);
  const titles = [
    { title: "Amber", rating: 10, audienceRating: 7 },
    { title: "Cobalt", rating: 2, audienceRating: 9 },
    { title: "Blue", rating: 3, audienceRating: 9 }
  ];
  assert.deepEqual(Array.from(context.sortLocal(titles, "audienceRating:desc"), (item) => item.title), ["Blue", "Cobalt", "Amber"]);
});
