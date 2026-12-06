// PLEXLA Cinematic Trailer Experience — pure identity-matching helpers.
// Kept dependency-free so they can be unit-tested without starting the bridge.
"use strict";

function normTitle(s) {
  return String(s || "").toLowerCase()
    .replace(/\(\d{4}\)/g, " ")
    .replace(/[^\p{L}\p{N} ]+/gu, " ")
    .replace(/\b(the|a|an)\b/g, " ")
    .replace(/\s+/g, " ").trim();
}

// Identity match: exact/close title + release-year agreement.
// A different release year (>1) is treated as a different title (remakes,
// reboots, sequels sharing a name). Returns 0..1 confidence; callers should
// require >= 0.6 before accepting a match.
function titleMatch(wantTitle, wantYear, candTitle, candYear) {
  var a = normTitle(wantTitle), b = normTitle(candTitle);
  if (!a || !b) return 0;
  var score = 0;
  if (a === b) score = 0.72;
  else if (b.indexOf(a) === 0 || a.indexOf(b) === 0) {
    // Prefix containment is only legitimate when the contained title is
    // multi-word, or the extra words are a benign release qualifier.
    // This prevents "Dune" from matching "Dune Drifter".
    var shorter = a.length <= b.length ? a : b;
    var longer = a.length <= b.length ? b : a;
    var rest = longer.slice(shorter.length).trim();
    var benign = /^(part|chapter|vol|volume|episode|movie|film|imax|remastered|special edition|final chapter|the movie|two|three)\b/.test(rest) ||
                 /^[ivx]+$/.test(rest);
    if (shorter.split(" ").length >= 2 || benign) score = 0.58;
    else return 0;
  } else {
    var aw = a.split(" "), bw = b.split(" ");
    var inter = aw.filter(function (w) { return bw.indexOf(w) !== -1; }).length;
    var union = aw.filter(function (w, i) { return aw.indexOf(w) === i; }).length +
                bw.filter(function (w, i) { return bw.indexOf(w) === i; }).length - inter;
    var jac = union > 0 ? inter / union : 0;
    if (jac < 0.6) return 0;
    score = 0.3 + jac * 0.25;
  }
  if (wantYear && candYear) {
    var dy = Math.abs(parseInt(wantYear, 10) - parseInt(candYear, 10));
    if (dy === 0) score += 0.28;
    else if (dy === 1) score += 0.12;
    else return 0;
  } else {
    score += 0.05;
  }
  return Math.min(1, score);
}

function guidOf(item, scheme) {
  var arr = item && (item.Guid || item.guid || []);
  if (!Array.isArray(arr)) arr = [arr];
  for (var i = 0; i < arr.length; i++) {
    var id = arr[i] && (arr[i].id || arr[i]["$"] || arr[i]);
    if (typeof id === "string" && id.indexOf(scheme + "://") === 0) return id.slice(scheme.length + 3);
  }
  var direct = item && (item.guid || "");
  if (typeof direct === "string" && direct.indexOf(scheme + "://") === 0) return direct.slice(scheme.length + 3);
  return "";
}

function firstPlexTrailer(extrasJson) {
  if (!extrasJson) return null;
  var mc = extrasJson.MediaContainer || extrasJson;
  var list = (mc && (mc.Metadata || mc.Directory)) || [];
  if (!Array.isArray(list)) list = [list];
  for (var i = 0; i < list.length; i++) {
    var x = list[i];
    if (!x) continue;
    var sub = String(x.subtype || x.subType || "").toLowerCase();
    var isTrailer = sub === "trailer" || /\btrailer\b/i.test(String(x.title || ""));
    if (!isTrailer) continue;
    var media = x.Media && x.Media[0];
    var part = media && media.Part && media.Part[0];
    if (part && part.key) return { kind: "plex-mp4", path: part.key, title: x.title || "Official Trailer" };
    if (typeof x.key === "string" && /^https?:\/\//i.test(x.key)) return { kind: "mp4", url: x.key, title: x.title || "Official Trailer" };
    if (typeof x.key === "string" && x.key.indexOf("/library/") === 0) return { kind: "plex-mp4", path: x.key, title: x.title || "Official Trailer" };
  }
  return null;
}

// Reject clips, featurettes, TV spots, reactions and mis-titled teasers.
function isRejectedTrailerName(name, type) {
  var n = String(name || "");
  if (/\b(reaction|review|recap|breakdown|explained|ranking)\b/i.test(n)) return true;
  if (/\b(featurette|behind the scenes|bloopers|interview|tv spot|clip)\b/i.test(n)) return true;
  if (/\bteaser\b/i.test(n) && String(type || "").toLowerCase() !== "teaser") return true;
  return false;
}

function pickTmdbVideo(videos, wantSeason) {
  var rs = (videos && videos.results) || [];
  var scored = [];
  for (var i = 0; i < rs.length; i++) {
    var v = rs[i];
    if (!v || v.site !== "YouTube" || !v.key) continue;
    var type = String(v.type || "").toLowerCase();
    if (type === "featurette" || type === "behind the scenes" || type === "bloopers") continue;
    var name = String(v.name || "");
    if (isRejectedTrailerName(name, type)) continue;
    var s = 0;
    if (type === "trailer") s += 40;
    else if (type === "teaser") s += 14;
    else s += 6;
    if (v.official === true) s += 26;
    if (String(v.iso_639_1 || "en").toLowerCase() === "en") s += 10;
    if (/\bofficial trailer\b/i.test(name)) s += 12;
    if (/\b(main|final|theatrical)\s+trailer\b/i.test(name)) s += 8;
    if (wantSeason != null && v.season != null && Number(v.season) === Number(wantSeason)) s += 22;
    scored.push({ s: s, v: v });
  }
  if (!scored.length) return null;
  scored.sort(function (a, b) { return b.s - a.s; });
  return scored[0].v;
}

module.exports = { normTitle, titleMatch, guidOf, firstPlexTrailer, isRejectedTrailerName, pickTmdbVideo };
