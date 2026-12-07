// Stage 03 — Cinematic Trailer Experience identity-matching unit tests.
// Pure logic only: no Plex, no network, no browser.
const assert = require("assert");
const TM = require("../plexla/bridge/trailer-match.js");

let pass = 0, fail = 0;
function t(name, fn) {
  try { fn(); console.log("[PASS] " + name); pass++; }
  catch (e) { console.log("[FAIL] " + name + " :: " + e.message); fail++; }
}

// --- Title normalization ----------------------------------------------------
t("CTE-U01 normalization strips year, punctuation, articles", () => {
  assert.strictEqual(TM.normTitle("The Batman (2022)"), "batman");
  assert.strictEqual(TM.normTitle("Dune: Part Two"), "dune part two");
});

// --- Exact identity --------------------------------------------------------
t("CTE-U02 exact title + exact year is a strong match", () => {
  const c = TM.titleMatch("Dune", 2021, "Dune", 2021);
  assert.ok(c >= 0.95, "confidence " + c);
});

t("CTE-U03 remake is rejected by release year", () => {
  assert.strictEqual(TM.titleMatch("Dune", 2021, "Dune", 1984), 0, "1984 must not match 2021");
  assert.strictEqual(TM.titleMatch("Total Recall", 2012, "Total Recall", 1990), 0);
});

t("CTE-U04 one-year tolerance accepted only as a weaker match", () => {
  const c = TM.titleMatch("Dune", 2021, "Dune", 2020);
  assert.ok(c >= 0.6 && c < 0.9, "confidence " + c);
});

t("CTE-U05 unrelated title sharing a word is rejected", () => {
  assert.strictEqual(TM.titleMatch("Dune", 2021, "Dune Drifter", 2020), 0);
});

t("CTE-U06 sequel with distinct subtitle matches correctly", () => {
  const c = TM.titleMatch("Dune: Part Two", 2024, "Dune: Part Two", 2024);
  assert.ok(c >= 0.95);
  assert.strictEqual(TM.titleMatch("Dune: Part Two", 2024, "Dune", 2021), 0);
});

t("CTE-U07 missing candidate year yields a cautious partial match", () => {
  const c = TM.titleMatch("Inception", 2010, "Inception", 0);
  assert.ok(c >= 0.6 && c < 0.8, "confidence " + c);
});

// --- External identifiers --------------------------------------------------
t("CTE-U08 guidOf extracts imdb and tmdb ids", () => {
  const item = { Guid: [{ id: "imdb://tt1160419" }, { id: "tmdb://438631" }] };
  assert.strictEqual(TM.guidOf(item, "imdb"), "tt1160419");
  assert.strictEqual(TM.guidOf(item, "tmdb"), "438631");
  assert.strictEqual(TM.guidOf({ Guid: [{ id: "imdb://tt1" }] }, "tmdb"), "");
});

// --- Plex extras -----------------------------------------------------------
t("CTE-U09 Plex trailer extras resolve to a playable part", () => {
  const json = { MediaContainer: { Metadata: [
    { subtype: "behindthescenes", title: "Making of" },
    { subtype: "trailer", title: "Official Trailer", Media: [{ Part: [{ key: "/library/parts/77/file.mp4" }] }] }
  ] } };
  const r = TM.firstPlexTrailer(json);
  assert.ok(r && r.kind === "plex-mp4" && r.path === "/library/parts/77/file.mp4");
});

t("CTE-U10 non-trailer extras are never selected", () => {
  const json = { MediaContainer: { Metadata: [{ subtype: "behindthescenes", title: "Featurette" }] } };
  assert.strictEqual(TM.firstPlexTrailer(json), null);
});

// --- TMDB video ranking ----------------------------------------------------
t("CTE-U11 official trailer outranks teaser and featurette", () => {
  const vids = { results: [
    { site: "YouTube", key: "F1", type: "Featurette", name: "Featurette" },
    { site: "YouTube", key: "T1", type: "Teaser", name: "Teaser" },
    { site: "YouTube", key: "O1", type: "Trailer", name: "Official Trailer", official: true, iso_639_1: "en" }
  ] };
  assert.strictEqual(TM.pickTmdbVideo(vids, null).key, "O1");
});

t("CTE-U12 reaction and clip videos are rejected", () => {
  const vids = { results: [
    { site: "YouTube", key: "R1", type: "Trailer", name: "Trailer Reaction", official: false },
    { site: "YouTube", key: "C1", type: "Clip", name: "Movie Clip" }
  ] };
  assert.strictEqual(TM.pickTmdbVideo(vids, null), null);
});

t("CTE-U13 season trailer is preferred for season-level content", () => {
  const vids = { results: [
    { site: "YouTube", key: "S0", type: "Trailer", name: "Official Trailer", official: true, iso_639_1: "en", season: 0 },
    { site: "YouTube", key: "S2", type: "Trailer", name: "Official Trailer", official: true, iso_639_1: "en", season: 2 }
  ] };
  assert.strictEqual(TM.pickTmdbVideo(vids, 2).key, "S2");
});

t("CTE-U14 non-YouTube providers are ignored", () => {
  const vids = { results: [{ site: "Vimeo", key: "V1", type: "Trailer", name: "Trailer" }] };
  assert.strictEqual(TM.pickTmdbVideo(vids, null), null);
});

t("CTE-U15 empty results are handled without throwing", () => {
  assert.strictEqual(TM.pickTmdbVideo({ results: [] }, null), null);
  assert.strictEqual(TM.pickTmdbVideo(null, null), null);
});


// --- Direct YouTube Data API scoring -------------------------------------
t("CTE-U16 official trailer on an official channel scores high", () => {
  const sc = TM.ytScore({ title: "Dune: Part Two | Official Trailer", channel: "Warner Bros. Pictures", durationSec: 180 }, "Dune: Part Two", 2024, false, null);
  assert.ok(sc >= 90, "score " + sc);
});

t("CTE-U17 reaction/clip titles are rejected", () => {
  assert.strictEqual(TM.ytScore({ title: "Dune Part Two Trailer Reaction", channel: "FanGuy", durationSec: 600 }, "Dune: Part Two", 2024, false, null), 0);
  assert.strictEqual(TM.ytScore({ title: "Dune Part Two Movie Clip", channel: "Movies", durationSec: 120 }, "Dune: Part Two", 2024, false, null), 0);
});

t("CTE-U18 unrelated title sharing a word is rejected", () => {
  assert.strictEqual(TM.ytScore({ title: "Dune Drifter Official Trailer", channel: "Indie Films", durationSec: 120 }, "Dune: Part Two", 2024, false, null), 0);
});

t("CTE-U19 very short videos are rejected", () => {
  assert.strictEqual(TM.ytScore({ title: "Dune Part Two Official Trailer", channel: "Warner Bros.", durationSec: 12 }, "Dune: Part Two", 2024, false, null), 0);
});

t("CTE-U20 season match adds weight for television", () => {
  const s1 = TM.ytScore({ title: "Severance Season 2 Official Trailer", channel: "Apple TV", durationSec: 150 }, "Severance", 2025, true, 2);
  const s2 = TM.ytScore({ title: "Severance Season 1 Official Trailer", channel: "Apple TV", durationSec: 150 }, "Severance", 2025, true, 2);
  assert.ok(s1 > s2, s1 + " vs " + s2);
});

t("CTE-U21 ISO-8601 durations parse correctly", () => {
  assert.strictEqual(TM.isoDurationSec("PT2M30S"), 150);
  assert.strictEqual(TM.isoDurationSec("PT1H2M3S"), 3723);
  assert.strictEqual(TM.isoDurationSec("junk"), 0);
});

console.log("SUMMARY " + (pass + fail) + " checks, " + fail + " FAIL");
process.exit(fail ? 1 : 0);
