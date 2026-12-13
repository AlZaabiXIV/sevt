import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { runInNewContext } from "node:vm";

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");
const receiver = read("../website/src/phone-voice.js");
const plexla = read("../website/apps/plexla.html");
const plexlaTitles = plexla.slice(plexla.indexOf('  function siniNormTitle('), plexla.indexOf('  async function phoneVoiceRequest('));
const titleChoices = plexlaTitles.slice(plexlaTitles.indexOf("  function siniTitleAliases("), plexlaTitles.indexOf("  function siniRankTitles(")) +
  plexlaTitles.slice(plexlaTitles.indexOf("  function siniChoiceKey("), plexlaTitles.indexOf("  /**"));
const plexlaAdapter = plexla.slice(
  plexla.indexOf("  async function phoneVoiceRequest("),
  plexla.indexOf("  function siniPlexSend()")
);

function command(created = Date.now()) {
  return {
    id: "row-id",
    created_at: new Date(created).toISOString(),
    expires_at: new Date(created + 30000).toISOString(),
    target_device_id: "main-pc",
    label: JSON.stringify({ id: "phone-id", targetDeviceId: "main-pc", deviceId: "phone", command: "play Interstellar" })
  };
}

test("the PLEXLA page polls its existing registration and acknowledges a playback result", async () => {
  const calls = [];
  const played = [];
  const body = {
    "list_devices_v2": [{ id: "unrelated", is_self: false }, { id: "main-pc", is_self: true, revoked: false }],
    heartbeat: true,
    claim_command: "claimed",
    mark_executed: true,
  };
  const context = {
    window: { addEventListener() {} },
    document: { hidden: false, addEventListener() {} },
    localStorage: { getItem: (name) => ({ "sevt.deviceKey": "key", "sevt.deviceSecret": "secret" })[name] },
    BRIDGE: "mock",
    SUPABASE_URL: "https://mock.invalid",
    SUPABASE_ANON: "mock",
    SINI_UID: () => "user",
    URLSearchParams,
    console,
    clearTimeout() {},
    setTimeout() {},
    siniIsPlayIntent: (text) => text.startsWith("play "),
    siniPlexLog() {},
    phonePlaybackMessage: (status) => status,
    showToast() {},
    siniPlayIntent(text, phone) {
      assert.ok(phone.canStart());
      played.push(text);
      phone.finish("executed");
      return true;
    },
    async webAuthFetch(url, options) {
      const request = new URL(url);
      calls.push({ path: request.pathname, query: request.searchParams, body: options.body && JSON.parse(options.body) });
      const name = request.pathname.split("/").at(-1);
      if (name === "nav_requests" && !options.body) {
        const columns = Object.keys(command());
        assert.ok(request.searchParams.get("select").split(",").every((column) => columns.includes(column)),
          "Phone playback must only select deployed nav_requests columns.");
        return { ok: true, json: async () => [command()] };
      }
      if (name === "nav_requests") return { ok: true, status: 201 };
      return { ok: true, json: async () => body[name.slice("itdm_".length)] };
    }
  };
  runInNewContext(receiver + plexlaAdapter + "\nstartPhonePlaybackReceiver();", context);
  await new Promise((resolve) => setImmediate(resolve));
  assert.deepEqual(played, ["play Interstellar"]);
  assert.equal(calls[2].query.get("target_device_id"), "eq.main-pc");
  assert.equal(calls[2].query.get("claimed_by"), "is.null");
  assert.deepEqual(calls[3].body, { p_id: "row-id", p_device_id: "main-pc", p_secret: "secret" });
  assert.equal(calls[5].path, "/rest/v1/rpc/itdm_mark_executed");
  const ack = JSON.parse(calls[4].body.label);
  assert.equal(ack.commandId, "phone-id");
  assert.equal(ack.status, "executed");
});

test("wrong-target, stale, cancelled and already-claimed requests never play", async () => {
  const window = {};
  let now = Date.now();
  runInNewContext(receiver, { window, setTimeout, clearTimeout, Date: Object.assign(class extends Date {}, { now: () => now }) });
  const effects = [];
  const adapter = {
    isActive: () => true,
    isPlayback: () => true,
    claim: async () => { effects.push("claim"); return "already-claimed-by-me"; },
    play: () => effects.push("play"),
    finish: () => effects.push("executed"),
    acknowledge: (_payload, status) => effects.push(status),
  };
  const receive = (row) => window.SevtPhoneVoice.receivePlayback(row, "main-pc", adapter);
  await receive(command(now - 12000));
  await receive({ ...command(now), target_device_id: "another-pc" });
  await receive({ ...command(now), status: "cancelled" });
  await receive({ ...command(now), claimed_by: "main-pc" });
  assert.deepEqual(effects, []);
  await receive(command(now));
  assert.deepEqual(effects, ["claim"]);

  adapter.claim = async () => { now += 12000; return "claimed"; };
  await receive(command(now));
  assert.deepEqual(effects, ["claim", "expired"]);

  adapter.claim = async () => "claimed";
  adapter.play = async (_command, _deadline, canStart) => {
    now += 12000;
    assert.equal(canStart(), false);
    return "expired";
  };
  await receive(command(now));
  assert.deepEqual(effects, ["claim", "expired", "expired"]);
});

test("an expired title lookup never reaches the PLEXLA player", async () => {
  const playback = plexla.slice(
    plexla.indexOf("  function siniNormTitle("),
    plexla.indexOf("  function startPhonePlaybackReceiver()")
  );
  let resolveSearch;
  let active = true;
  const outcomes = [];
  const context = {
    BRIDGE: "mock",
    SINI_LAST_ITEM: null,
    pmde: () => new Promise((resolve) => { resolveSearch = resolve; }),
    siniPlexSay() {},
    openPlayer() { assert.fail("An expired request reached the player."); }
  };
  runInNewContext(playback, context);
  assert.equal(context.siniPlayIntent("play Interstellar", {
    deadline: Date.now() + 1000,
    canStart: () => active,
    finish: (status) => outcomes.push(status)
  }), true);
  active = false;
  resolveSearch({ status: "ok", data: { MediaContainer: { Hub: [{ Metadata: [
    { ratingKey: "1", title: "Interstellar", type: "movie" }
  ] }] } } });
  await new Promise((resolve) => setImmediate(resolve));
  assert.deepEqual(outcomes, ["expired"]);
});

test("identical title and year editions can use the first playable copy", async () => {
  const playback = plexla.slice(
    plexla.indexOf("  function siniNormTitle("),
    plexla.indexOf("  async function phoneVoiceRequest(")
  );
  const selected = [];
  const playable = { ratingKey: "2", type: "movie", title: "World War Z", year: 2013,
    Media: [{ Part: [{ key: "/library/parts/2/file" }] }] };
  const unplayable = { ratingKey: "1", type: "movie", title: "World War Z", year: 2013 };
  const context = {
    BRIDGE: "mock",
    SINI_LAST_ITEM: null,
    pmde: async () => ({ status: "ok", data: { MediaContainer: { Hub: [{ Metadata: [unplayable, playable] }] } } }),
    siniPlexSay() {},
    openPlayer(item) { selected.push(item.ratingKey); return true; }
  };
  runInNewContext(playback, context);
  assert.equal(context.siniPlayIntent("play World War Z"), true);
  await new Promise((resolve) => setImmediate(resolve));
  assert.deepEqual(selected, ["2"]);
});

test("pause keeps the player open and stop closes it", async () => {
  const effects = [];
  const player = { hidden: false };
  const context = {
    window: {},
    current: {},
    $: (selector) => selector === "#player" ? player : { pause() { effects.push("pause"); } },
    closePlayer() { effects.push("close"); player.hidden = true; },
    siniPlayerTitle: () => "Seventh Son",
    siniPlexLog() {}, showToast() {}, siniPlexSay() {},
    siniIsPlayIntent: () => false,
  };
  const controls = plexla.slice(plexla.indexOf("  function siniApplyControl("), plexla.indexOf("  function siniPlayFromCmd("));
  runInNewContext(receiver + controls + plexlaAdapter, context);
  const send = (text) => context.phonePlexCommand(text, Date.now() + 12000, () => true, {}, {}, "main-pc");
  assert.equal((await send("Pause the movie")).status, "executed");
  assert.equal(player.hidden, false);
  assert.equal((await send("Stop the movie")).status, "executed");
  assert.equal(player.hidden, true);
  assert.deepEqual(effects, ["pause", "close"]);
});

test("GPS commands leave PLEXLA through a same-account handoff consumed only once", async () => {
  const saved = new Map();
  const effects = [];
  const context = {
    window: {},
    document: { hidden: false },
    current: {},
    sessionStorage: {
      getItem: (key) => saved.get(key) || null,
      setItem: (key, value) => saved.set(key, value),
      removeItem: (key) => saved.delete(key)
    },
    SINI_UID: () => "sevt-account",
    closePlayer: () => effects.push("close"),
    location: { assign: (url) => effects.push(url) },
    siniIsPlayIntent: () => false,
  };
  runInNewContext(receiver + titleChoices + plexlaAdapter, context);
  const payload = { id: "phone-id", command: "Open GPS", targetDeviceId: "main-pc" };
  const result = await context.phonePlexCommand(payload.command, Date.now() + 12000, () => true,
    payload, { id: "row-id" }, "main-pc");
  assert.equal(result, "handoff");
  assert.deepEqual(effects, ["close", "../"]);
  const accepted = context.window.SevtPhoneVoice.take("launcher", "sevt-account", "main-pc");
  assert.equal(accepted.rowId, "row-id");
  assert.equal(accepted.payload.command, "Open GPS");
  assert.equal(context.window.SevtPhoneVoice.take("launcher", "sevt-account", "main-pc"), null);
});

test("a casual year request picks a matching movie and recommendations only reply", async () => {
  const existing = { ratingKey: "1", title: "A Movie from 2006", type: "movie", year: 2006, rating: 8 };
  const wrong = { ratingKey: "2", title: "A Movie from 2020", type: "movie", year: 2020, rating: 9 };
  const effects = [];
  const values = new Map();
  const context = {
    window: {},
    availableLibraries: () => [{ key: "authorized", type: "movie" }],
    BRIDGE: "configured",
    SINI_LAST_ITEM: null,
    SINI_UID: () => "owner",
    sessionStorage: { getItem: (key) => values.get(key), setItem: (key, value) => values.set(key, value), removeItem: (key) => values.delete(key) },
    siniIsPlayIntent: (command) => /play/.test(command),
    siniNormTitle: (title) => title.toLowerCase(),
    isWatchedItem: () => false,
    pmde: async (url) => {
      assert.ok(url.includes("year=2006"));
      return { status: "ok", data: { MediaContainer: { Metadata: [wrong, existing], totalSize: 2 } } };
    },
    mdm: async (id) => ({ status: "ok", item: { ratingKey: id, year: 2006 } }),
    openPlayer(item, opts) { effects.push(item.ratingKey); opts.phone.finish("executed"); return true; },
    siniPlexLog() {}, showToast() {}, siniPlexSay() {},
  };
  runInNewContext(receiver + titleChoices + plexlaAdapter, context);
  const run = (text) => context.phonePlexCommand(text, Date.now() + 12000, () => true, {}, {}, "main-pc");
  assert.match((await run("What should I watch from 2006?")).message, /Number one, A Movie from 2006/);
  assert.deepEqual(effects, []);
  assert.equal((await run("Play the first one")).status, "executed");
  assert.equal((await run("Play any movie released in two thousand six")).status, "executed");
  assert.deepEqual(effects, ["1", "1"]);
});

test("random playback can try another matching movie after a failed stream", async () => {
  const items = ["Bad stream", "Good stream"].map((title, i) => ({
    ratingKey: String(i + 1), title, type: "movie", year: 2006
  }));
  const effects = [];
  const context = {
    window: {},
    availableLibraries: () => [{ key: "authorized", type: "movie" }],
    BRIDGE: "configured",
    SINI_LAST_ITEM: null,
    SINI_UID: () => "owner",
    Math: Object.assign(Object.create(Math), { random: () => 0 }),
    siniIsPlayIntent: () => true,
    siniNormTitle: (title) => title.toLowerCase(),
    pmde: async () => ({ status: "ok", data: { MediaContainer: { Metadata: items, totalSize: 2 } } }),
    mdm: async (id) => ({ status: "ok", item: { ratingKey: id, year: 2006 } }),
    openPlayer(item, opts) {
      effects.push(item.ratingKey);
      opts.phone.finish(item.ratingKey === "1" ? "execution-error" : "executed");
      return true;
    },
    siniPlexLog() {}, showToast() {}, siniPlexSay() {},
  };
  runInNewContext(receiver + titleChoices + plexlaAdapter, context);
  const result = await context.phonePlexCommand("Play any movie from 2006", Date.now() + 12000, () => true, {}, {}, "main-pc");
  assert.equal(result.status, "executed");
  assert.match(result.message, /Good stream \(2006\)/);
  assert.deepEqual(effects, ["1", "2"]);
});

test("short spoken and typed year requests preserve the exact release year", () => {
  const context = { window: {} };
  runInNewContext(receiver, context);
  const parse = context.window.SevtPhoneVoice.movieRequest;
  assert.equal(parse("Play a random movie from 2023").year, 2023);
  assert.equal(parse("Play a random movie from twenty twenty-three").year, 2023);
  assert.equal(parse("Play a movie from twenty twenty four.").year, 2024);
  assert.equal(parse("Play a movie released in two thousand and twenty-four please").year, 2024);
  assert.equal(parse("Play a random movie from nineteen ninety-nine").year, 1999);
  assert.equal(parse("Play a random movie from twenty twenty for").needsYear, true);
  assert.equal(parse("Play a random movie from").needsYear, true);
  assert.equal(parse("Play a random movie from my watchlist").needsYear, false);
  assert.equal(parse("Play 2012"), null);
});

test("a year request can use a filtered page without a count and rechecks the actual movie before playback", async () => {
  const candidates = [
    { ratingKey: "drift", title: "Stale metadata", type: "movie", year: 2024 },
    { ratingKey: "other", title: "Wrong year", type: "movie", year: 2010 },
    { ratingKey: "match", title: "Exact release", type: "movie", originallyAvailableAt: "2024-06-03" }
  ];
  const queries = [];
  const reads = [];
  const played = [];
  const replies = [];
  let returned = candidates;
  const context = {
    window: {},
    availableLibraries: () => [{ key: "authorized", type: "movie" }],
    BRIDGE: "configured",
    SINI_LAST_ITEM: null,
    Math: Object.assign(Object.create(Math), { random: () => 0 }),
    siniIsPlayIntent: () => true,
    siniPlayIntent: () => assert.fail("A constrained request reached title fallback"),
    siniNormTitle: title => title.toLowerCase(),
    pmde: async (url) => {
      queries.push(url);
      return { status: "ok", data: { MediaContainer: { Metadata: returned } } };
    },
    mdm: async (id) => {
      reads.push(id);
      return { status: "ok", item: id === "match" ? candidates[2] : { ratingKey: id, year: 2010 } };
    },
    openPlayer(item, opts) {
      played.push(item.ratingKey);
      opts.phone.finish("executed");
      return true;
    },
    siniPlexLog() {}, showToast() {}, siniPlexSay: message => replies.push(message),
  };
  runInNewContext(receiver + titleChoices + plexlaAdapter, context);
  const send = text => context.phonePlexCommand(text, Date.now() + 12000, () => true);
  const result = await send("Play a movie from twenty twenty four");
  assert.equal(result.status, "executed");
  assert.match(result.message, /Exact release \(2024\)/);
  assert.ok(queries.every(query => query.includes("year=2024")));
  assert.deepEqual(reads, ["drift", "match"]);
  assert.deepEqual(played, ["match"]);

  returned = [candidates[1]];
  const noMatch = await send("Play a random movie from 2023");
  assert.equal(noMatch.status, "not-found");
  assert.match(replies.at(-1), /couldn't find a movie from 2023/);
  assert.ok(queries.at(-1).includes("year=2023"));
  assert.equal((await send("Play a random movie from twenty twenty for")).status, "needs-selection");
  assert.match(replies.at(-1), /Which release year/);
  assert.equal(queries.length, 2);
  assert.deepEqual(played, ["match"]);
});

function voiceMovieMatches(items, decideSearch = () => items) {
  let uid = "owner";
  let now = Date.now();
  const played = [];
  const searched = [];
  const values = new Map();
  const context = {
    window: {}, BRIDGE: "mock", SINI_LAST_ITEM: null,
    Date: Object.assign(class extends Date {}, { now: () => now }),
    SINI_UID: () => uid,
    sessionStorage: { getItem: key => values.get(key) || null, setItem: (key, value) => values.set(key, value), removeItem: key => values.delete(key) },
    pmde: async path => {
      const term = new URL(path, "https://mock.invalid").searchParams.get("query");
      searched.push(term);
      return { status: "ok", data: { MediaContainer: { Hub: [{ Metadata: decideSearch(term) }] } } };
    },
    mdm: async key => ({ status: "ok", item: items.find(item => item.ratingKey === key) }),
    openPlayer(item, opts) { played.push(item.ratingKey); opts.phone.finish("executed"); return true; },
    siniPlexLog() {}, showToast() {}, siniPlexSay() {},
  };
  runInNewContext(receiver + plexlaTitles + plexlaAdapter, context);
  const run = (text, deviceId = "phone-a", targetDeviceId = "pc") =>
    context.phonePlexCommand(text, now + 12000, () => true, { deviceId, targetDeviceId }, {}, targetDeviceId);
  return { run, searched, played, account: user => { uid = user; }, advance: ms => { now += ms; } };
}

function voiceFilm(ratingKey, title, year) {
  return { ratingKey, title, year, type: "movie", Media: [{ Part: [{ key: "/part/" + ratingKey }] }] };
}

test("a single strong transcript match survives an empty first Plex search and plays", async () => {
  const movie = voiceFilm("arrietty", "The Secret World of Arrietty AKA the Borrower Arrietty Kari Gurashi No Arietti", 2010);
  const other = voiceFilm("pets", "The Secret Life of Pets", 2016);
  const session = voiceMovieMatches([movie, other], term => term === "secret wor" ? [other, movie] : []);
  const result = await session.run("Play the secret word of Harriet tea");
  assert.equal(result.status, "executed");
  assert.match(result.message, /The Secret World of Arrietty/);
  assert.deepEqual(session.played, ["arrietty"]);
  assert.ok(session.searched.includes("secret wor"));
  assert.doesNotMatch(result.message, /AKA/);
});

test("numbered remakes speak at most three choices and play only the latest scoped selection once", async () => {
  const titles = [
    voiceFilm("old", "King Kong", 1933), voiceFilm("middle", "King Kong", 1976),
    voiceFilm("new", "King Kong", 2005), voiceFilm("extra", "King Kong", 2026)
  ];
  const session = voiceMovieMatches(titles);
  const ask = () => session.run("Play King Kong");
  const options = await ask();
  assert.equal(options.status, "needs-selection");
  assert.match(options.message, /Number one, King Kong, 1933.*Number two, King Kong, 1976.*Number three, King Kong, 2005/);
  assert.doesNotMatch(options.message, /2026/);
  assert.deepEqual(session.played, []);
  assert.equal((await session.run("I mean number two", "phone-b")).status, "needs-selection");
  assert.equal((await session.run("number two", "phone-a", "other-pc")).status, "needs-selection");
  session.account("another-user");
  assert.equal((await session.run("number two")).status, "needs-selection");
  session.account("owner");
  const choice = await session.run("I mean number to");
  assert.equal(choice.status, "executed");
  assert.match(choice.message, /King Kong.*1976/);
  assert.equal((await session.run("number two")).status, "needs-selection");
  await ask();
  session.advance(120001);
  assert.equal((await session.run("number one")).status, "needs-selection");
  await ask();
  assert.equal((await session.run("Cancel")).status, "executed");
  assert.equal((await session.run("number one")).status, "needs-selection");
  assert.deepEqual(session.played, ["middle"]);
});

test("unrelated results stay idle and a weak single match offers a choice", async () => {
  const movie = voiceFilm("pets", "The Secret Life of Pets", 2016);
  const episode = { ...voiceFilm("episode", "Reset the World", 2023), type: "episode" };
  const session = voiceMovieMatches([movie, episode]);
  assert.equal((await session.run("Play something completely unrelated")).status, "not-found");
  const single = await session.run("Play Secret Life");
  assert.equal(single.status, "needs-selection");
  assert.match(single.message, /Number one, The Secret Life of Pets/);
  assert.deepEqual(session.played, []);
  assert.equal((await session.run("Option three")).status, "needs-selection");
  assert.equal((await session.run("I mean number one")).status, "executed");
});
