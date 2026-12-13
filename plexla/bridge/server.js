// PLEXLA Media Server Connector v2
// Authenticated, read-only proxy between SEVT/PLEXLA and one designated Plex server.
// Node >= 18. Zero npm dependencies.
//
// Security model:
//  - The Plex administrator token never leaves this process.
//  - Every media request requires a verified Supabase access token.
//  - Media access is controlled by MEDIA_ACCESS (all registered or a UUID allowlist).
//  - Only a narrow read-only Plex path allowlist is proxied.
//  - Browser-controlled headers are not forwarded upstream.
//  - The connector binds to loopback by default.
//  - /local/status requires a local management key and is never CORS-enabled.

"use strict";

const http = require("http");
const https = require("https");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { isIP } = require("net");
const { URL } = require("url");
const TM = require("./trailer-match");
const normTitle = TM.normTitle, titleMatch = TM.titleMatch, guidOf = TM.guidOf, firstPlexTrailer = TM.firstPlexTrailer, pickTmdbVideo = TM.pickTmdbVideo;
const ytOfficialChannel = TM.ytOfficialChannel, ytScore = TM.ytScore, isoDurationSec = TM.isoDurationSec;

const VERSION = "2.2.5";
const STARTED = Date.now();

function defaultDataDir() {
  if (process.env.PLEXLA_DATA_DIR) return process.env.PLEXLA_DATA_DIR;
  if (process.platform === "win32" && process.env.ProgramData) return path.join(process.env.ProgramData, "PLEXLA");
  return __dirname;
}
const DATA_DIR = defaultDataDir();
const CONFIG_PATH = process.env.PLEXLA_CONFIG || path.join(DATA_DIR, "config.json");

function loadConfigFile() {
  try {
    if (!fs.existsSync(CONFIG_PATH)) return {};
    var raw = fs.readFileSync(CONFIG_PATH, "utf8");
    // Tolerate a UTF-8 BOM written by older tools; JSON.parse rejects it.
    if (raw.charCodeAt(0) === 0xFEFF) raw = raw.slice(1);
    return JSON.parse(raw);
  } catch (e) {
    console.error("[connector] config file could not be read:", e.message);
    return {};
  }
}
const FILE = loadConfigFile();

function pick(envName, fileKey, fallback) {
  if (process.env[envName] != null && process.env[envName] !== "") return process.env[envName];
  if (FILE[fileKey] != null && FILE[fileKey] !== "") return FILE[fileKey];
  return fallback;
}
function pickList(envName, fileKey, fallback) {
  var v = pick(envName, fileKey, fallback);
  if (Array.isArray(v)) return v.map(String).map((s) => s.trim()).filter(Boolean);
  return String(v == null ? "" : v).split(",").map((s) => s.trim()).filter(Boolean);
}

const PORT = parseInt(pick("PORT", "port", "4000"), 10) || 4000;
const BIND = pick("BIND", "bind", "127.0.0.1");
const PLEX_URL = String(pick("PLEX_URL", "plexUrl", "http://127.0.0.1:32400")).replace(/\/+$/, "");
const SUPABASE_URL = String(pick("SUPABASE_URL", "supabaseUrl", "")).replace(/\/+$/, "");
const SUPABASE_ANON = String(pick("SUPABASE_ANON", "supabaseAnon", ""));
const SEVT_ORIGIN = String(pick("SEVT_ORIGIN", "sevtOrigin", "https://alzaabixiv.github.io")).replace(/\/+$/, "");
const AUTH_CACHE_MS = Math.max(0, Math.min(600000, parseInt(pick("AUTH_CACHE_MS", "authCacheMs", "60000"), 10) || 60000));
function resolveMediaAccess() {
  var raw;
  if (Object.prototype.hasOwnProperty.call(process.env, "MEDIA_ACCESS")) raw = process.env.MEDIA_ACCESS;
  else if (Object.prototype.hasOwnProperty.call(FILE, "mediaAccess")) raw = FILE.mediaAccess;
  else raw = null;
  if (raw == null) return [];
  if (Array.isArray(raw)) return raw.map(String).map(function (s) { return s.trim(); }).filter(Boolean);
  return String(raw).split(",").map(function (s) { return s.trim(); }).filter(Boolean);
}
const MEDIA_LIST = resolveMediaAccess();
const MEDIA_ALL = MEDIA_LIST.length === 1 && MEDIA_LIST[0].toLowerCase() === "all";
const MANAGEMENT_KEY = String(pick("PLEXLA_MANAGEMENT_KEY", "managementKey", "") || "");
const ACTIVITY_NETWORK = String(pick("ACTIVITY_NETWORK", "activityNetwork", "false")) === "true";
const TRUST_ACTIVITY_CLOUDFLARE = String(pick("ACTIVITY_TRUST_CLOUDFLARE", "activityTrustCloudflare", "false")) === "true";
const PUBLIC_HOSTNAME = String(pick("PUBLIC_HOSTNAME", "publicHostname", "") || "");

function readToken() {
  if (process.env.PLEX_TOKEN) return process.env.PLEX_TOKEN.trim();
  if (FILE.plexToken) return String(FILE.plexToken).trim();
  var candidates = [];
  if (process.env.PLEX_TOKEN_FILE) candidates.push(process.env.PLEX_TOKEN_FILE);
  if (FILE.plexTokenFile) candidates.push(FILE.plexTokenFile);
  candidates.push(path.join(DATA_DIR, "token.txt"));
  candidates.push(path.join(__dirname, "token.txt"));
  for (var i = 0; i < candidates.length; i++) {
    try { return fs.readFileSync(candidates[i], "utf8").trim(); } catch (e) {}
  }
  return "";
}
const PLEX_TOKEN = readToken();

function cors(origin) {
  var allowed = origin === SEVT_ORIGIN || /^https?:\/\/localhost(:\d+)?$/.test(origin || "") || /^https?:\/\/127\.0\.0\.1(:\d+)?$/.test(origin || "");
  if (!allowed) return { "Vary": "Origin" };
  return {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Methods": "GET, OPTIONS",
    "Access-Control-Allow-Headers": "Authorization, Accept, Range, Content-Type, X-SEVT-Developer-Session",
    "Access-Control-Expose-Headers": "Content-Length, Content-Range, Content-Type, Accept-Ranges, Content-Disposition",
    "Vary": "Origin"
  };
}
function send(res, status, headers, body) {
  var h = Object.assign({ "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" }, headers || {});
  res.writeHead(status, h);
  res.end(body);
}
function json(res, status, obj, origin) {
  return send(res, status, Object.assign({ "Content-Type": "application/json; charset=utf-8" }, cors(origin)), JSON.stringify(obj));
}

const authCache = new Map();
const AUTH_CACHE_MAX = 500;
function tokenKey(token) { return crypto.createHash("sha256").update(token).digest("hex"); }
function pruneAuthCache() {
  if (authCache.size <= AUTH_CACHE_MAX) return;
  var now = Date.now();
  authCache.forEach(function (v, k) { if (now - v.at > AUTH_CACHE_MS) authCache.delete(k); });
  while (authCache.size > AUTH_CACHE_MAX) authCache.delete(authCache.keys().next().value);
}

function verifySupabase(token) {
  if (!token || !SUPABASE_URL || !SUPABASE_ANON) return Promise.resolve(null);
  var key = tokenKey(token);
  var hit = authCache.get(key);
  if (hit && Date.now() - hit.at < AUTH_CACHE_MS) return Promise.resolve(hit.user);
  return new Promise(function (resolve) {
    var u = new URL(SUPABASE_URL + "/auth/v1/user");
    var lib = u.protocol === "https:" ? https : http;
    var req = lib.request(u, { method: "GET", headers: { apikey: SUPABASE_ANON, Authorization: "Bearer " + token } }, function (up) {
      var b = "";
      up.on("data", function (c) { b += c; });
      up.on("end", function () {
        if (up.statusCode !== 200) return resolve(null);
        try {
          var j = JSON.parse(b);
          if (!j || !j.id) return resolve(null);
          authCache.set(key, { at: Date.now(), user: j });
          pruneAuthCache();
          resolve(j);
        } catch (e) { resolve(null); }
      });
    });
    req.on("error", function () { resolve(null); });
    req.setTimeout(6000, function () { req.destroy(); resolve(null); });
    req.end();
  });
}

function userAllowed(user) {
  if (!user || !user.id) return false;
  if (MEDIA_ALL) return true;
  return MEDIA_LIST.indexOf(String(user.id)) !== -1;
}

// Narrow read-only allowlist. Query strings are removed before matching.
var ALLOWED = [
  /^\/library\/sections\/?$/,
  /^\/library\/sections\/\d+\/all$/,
  /^\/library\/sections\/\d+\/recentlyAdded$/,
  /^\/library\/sections\/\d+\/collections(\/\d+)?$/,
  /^\/library\/metadata\/\d+$/,
  /^\/library\/metadata\/\d+\/children$/,
  /^\/library\/metadata\/\d+\/theme(?:\/\d+)?$/,
  /^\/library\/metadata\/\d+\/(thumb|art)(\/\d+)?$/,
  /^\/library\/onDeck$/,
  /^\/library\/recentlyAdded$/,
  /^\/hubs\/search$/,
  /^\/availability$/,
  /^\/library\/parts\/[A-Za-z0-9._-]+\/[A-Za-z0-9._-]+$/,
  /^\/library\/streams\/\d+$/,
  /^\/video\/:\/transcode\/[A-Za-z0-9._\/-]+$/,
  /^\/photo\/:\/transcode\/[A-Za-z0-9._\/-]+$/
];
function pathAllowed(p) { return ALLOWED.some(function (r) { return r.test(p); }); }

function plexHealth() {
  return new Promise(function (resolve) {
    if (!PLEX_TOKEN) return resolve({ ok: false, upstream: "unconfigured", latencyMs: null });
    var t0 = Date.now();
    var u;
    try { u = new URL("/identity", PLEX_URL + "/"); } catch (e) { return resolve({ ok: false, upstream: "unconfigured", latencyMs: null }); }
    var lib = u.protocol === "https:" ? https : http;
    var req = lib.request(u, { method: "GET", headers: { "X-Plex-Token": PLEX_TOKEN, Accept: "application/json" } }, function (up) {
      up.resume();
      up.on("end", function () { resolve({ ok: up.statusCode === 200, upstream: up.statusCode === 200 ? "online" : "offline", latencyMs: Date.now() - t0 }); });
    });
    req.on("error", function () { resolve({ ok: false, upstream: "offline", latencyMs: Date.now() - t0 }); });
    req.setTimeout(4000, function () { req.destroy(); resolve({ ok: false, upstream: "offline", latencyMs: Date.now() - t0 }); });
    req.end();
  });
}

function safeLocation(loc) {
  try {
    var u = new URL(loc, PLEX_URL + "/");
    var base = new URL(PLEX_URL);
    if (u.host !== base.host) return null;
    u.searchParams.delete("X-Plex-Token");
    u.searchParams.delete("x-plex-token");
    return u.pathname + (u.search || "");
  } catch (e) { return null; }
}

var FORWARD_HEADERS = ["accept", "range", "if-none-match", "if-modified-since", "user-agent"];
// ---- Transcode session ownership -------------------------------------
// A Plex server with a small transcode limit refuses a NEW session identifier
// for a media whose previous session is still held. The connector tracks the
// session it last proxied per media path and releases it before a new start,
// so a replay does not depend on the client's teardown timing.
var transcodeByPath = new Map();
var TRANSCODE_TRACK_MAX = 200;

function plexGet(pathOnly) {
  return new Promise(function (resolve) {
    var target;
    try { target = new URL(pathOnly, PLEX_URL + "/"); } catch (e) { return resolve(false); }
    var lib = target.protocol === "https:" ? https : http;
    var r = lib.request(target, { method: "GET", headers: { host: target.host, "X-Plex-Token": PLEX_TOKEN, accept: "application/json" } }, function (up) {
      up.resume();
      up.on("end", function () { resolve(up.statusCode >= 200 && up.statusCode < 400); });
    });
    r.on("error", function () { resolve(false); });
    r.setTimeout(4000, function () { r.destroy(); resolve(false); });
    r.end();
  });
}

function releaseTranscodeSession(sessionId) {
  if (!sessionId) return Promise.resolve(false);
  return plexGet("/video/:/transcode/universal/stop?session=" + encodeURIComponent(sessionId));
}

async function releaseStaleTranscode(pathOnly, query) {
  var key = String(query.get("path") || "");
  var sid = String(query.get("session") || "");
  if (!key || !sid) return;
  var prev = transcodeByPath.get(key);
  if (prev && prev !== sid) {
    console.log("[connector] releasing stale transcode", prev, "for", key);
    await releaseTranscodeSession(prev);
  }
  transcodeByPath.set(key, sid);
  if (transcodeByPath.size > TRANSCODE_TRACK_MAX) {
    transcodeByPath.delete(transcodeByPath.keys().next().value);
  }
}

// These counters cover authenticated Plex proxy response/request bodies only.
const activityNetwork = new Map();
let activityCapture = { until: 0, active: false, pending: null };

async function activityRpc(name, token, developer) {
  const headers = { apikey: SUPABASE_ANON, Authorization: "Bearer " + token, "Content-Type": "application/json" };
  if (developer) headers["X-SEVT-Developer-Session"] = developer;
  const response = await fetch(SUPABASE_URL + "/rest/v1/rpc/" + name, {
    method: "POST",
    headers,
    body: "{}",
    signal: AbortSignal.timeout(3500)
  });
  return response.ok ? response.json() : null;
}

function activityCollecting(token) {
  if (!ACTIVITY_NETWORK) return Promise.resolve(false);
  if (activityCapture.until > Date.now()) return Promise.resolve(activityCapture.active);
  if (!activityCapture.pending) {
    activityCapture.pending = activityRpc("sevt_activity_capture_enabled", token)
      .then(function (enabled) { return enabled === true; }).catch(function () { return false; })
      .then(function (enabled) {
        activityCapture = { until: Date.now() + 10000, active: enabled, pending: null };
        if (!enabled) activityNetwork.clear();
        return enabled;
      });
  }
  return activityCapture.pending;
}

function activityClientIp(req) {
  const peer = String(req.socket.remoteAddress || "").replace(/^::ffff:/, "");
  const local = peer === "::1" || peer === "127.0.0.1";
  if (!isIP(peer)) return null;
  if (!local) return peer;
  const cloudflare = req.headers["cf-connecting-ip"];
  return TRUST_ACTIVITY_CLOUDFLARE && typeof cloudflare === "string" && isIP(cloudflare) ? cloudflare : null;
}

function activityNetworkBody(req, auth, received, sent) {
  activityCollecting(auth.token).then(function (enabled) {
    if (!enabled) return;
    const now = Date.now();
    const minute = Math.floor(now / 60000);
    const id = auth.user.id;
    const entry = activityNetwork.get(id) || { bins: new Map() };
    const bin = entry.bins.get(minute) || { sent: 0, received: 0 };
    bin.sent += sent;
    bin.received += received;
    entry.bins.set(minute, bin);
    entry.ip = activityClientIp(req);
    entry.seen_at = now;
    activityNetwork.delete(id);
    activityNetwork.set(id, entry);
    for (const at of entry.bins.keys()) if (at <= minute - 60) entry.bins.delete(at);
    if (activityNetwork.size > 256) activityNetwork.delete(activityNetwork.keys().next().value);
  });
}

async function activityNetworkReply(req, res, origin, token) {
  const permissions = await activityRpc("sevt_activity_access_status", token, req.headers["x-sevt-developer-session"])
    .catch(function () { return null; });
  if (!permissions || !permissions.viewer) return json(res, 403, { error: "dashboard access required" }, origin);
  if (!permissions.capture || !ACTIVITY_NETWORK) {
    if (!permissions.capture) activityNetwork.clear();
    return json(res, 200, { enabled: false, rows: [] }, origin);
  }
  const minute = Math.floor(Date.now() / 60000);
  const rows = [];
  for (const [userId, entry] of activityNetwork) {
    const totals = { user_id: userId, ip: entry.ip, seen_at: new Date(entry.seen_at).toISOString(), sent: 0, received: 0 };
    for (const [at, bin] of entry.bins) {
      if (at <= minute - 60) continue;
      totals.sent += bin.sent;
      totals.received += bin.received;
    }
    if (totals.sent || totals.received) rows.push(totals);
  }
  return json(res, 200, { enabled: true, rows: rows }, origin);
}

function proxy(req, res, plexPath, origin, activityAuth) {
  var target;
  try { target = new URL(plexPath, PLEX_URL + "/"); } catch (e) { return json(res, 400, { error: "invalid request path" }, origin); }
  var lib = target.protocol === "https:" ? https : http;
  var headers = { host: target.host, "X-Plex-Token": PLEX_TOKEN, accept: req.headers.accept || "application/json" };
  FORWARD_HEADERS.forEach(function (h) { if (req.headers[h]) headers[h] = req.headers[h]; });
  var sent = 0, received = 0;
  if (activityAuth && ACTIVITY_NETWORK) {
    req.on("data", function (chunk) { received += chunk.length; });
    res.once("finish", function () { activityNetworkBody(req, activityAuth, received, sent); });
  }
  var upstream = lib.request(target, { method: "GET", headers: headers }, function (up) {
    if (activityAuth && ACTIVITY_NETWORK) up.on("data", function (chunk) { sent += chunk.length; });
    var h = Object.assign({}, cors(origin));
    ["content-type", "content-length", "content-range", "accept-ranges", "content-disposition", "cache-control", "etag", "last-modified"].forEach(function (k) {
      if (up.headers[k]) h[k] = up.headers[k];
    });
    if (up.headers.location) {
      var safe = safeLocation(up.headers.location);
      if (safe) h.location = safe;
    }
    Object.keys(up.headers).forEach(function (k) { if (k.indexOf("x-plex-") === 0) h[k] = up.headers[k]; });
    res.writeHead(up.statusCode || 200, h);
    up.pipe(res);
  });
  upstream.on("error", function () {
    if (!res.headersSent) json(res, 502, { error: "upstream unreachable" }, origin); else res.end();
  });
  upstream.setTimeout(120000, function () { upstream.destroy(); if (!res.headersSent) json(res, 504, { error: "upstream timeout" }, origin); });
  req.pipe(upstream);
}

function safeEqual(a, b) {
  if (!a || !b) return false;
  var ab = Buffer.from(String(a));
  var bb = Buffer.from(String(b));
  if (ab.length !== bb.length) return false;
  return crypto.timingSafeEqual(ab, bb);
}

// ---------------------------------------------------------------------------
// Cinematic Trailer Experience (CTE) — official trailer resolution.
// Tier 1: Plex trailer/extras already in the owner's library (no credentials).
// Tier 2: TMDB (optional free key configured on this host only) for official
//         YouTube trailers with authoritative movie/TV identity matching.
// Tier 3: Owner-curated override map (DATA_DIR/trailers.json).
// No credential is ever sent to the browser; the browser receives only a
// resolved playback descriptor.
// ---------------------------------------------------------------------------
const TMDB_API_KEY = String(pick("TMDB_API_KEY", "tmdbApiKey", "") || "");
const YOUTUBE_API_KEY = String(pick("YOUTUBE_API_KEY", "youtubeApiKey", "") || "");
const TMDB_BASE = "https://api.themoviedb.org/3";
const TRAILER_FOUND_MS = Math.max(60000, parseInt(pick("TRAILER_CACHE_MS", "trailerCacheMs", String(6 * 3600 * 1000)), 10) || 6 * 3600 * 1000);
const TRAILER_NONE_MS = Math.max(30000, parseInt(pick("TRAILER_NONE_CACHE_MS", "trailerNoneCacheMs", String(30 * 60 * 1000)), 10) || 30 * 60 * 1000);
const trailerCache = new Map();
const trailerInflight = new Map();
const TRAILER_CACHE_MAX = 800;

function httpJson(urlObj, headers) {
  return new Promise(function (resolve) {
    var lib = urlObj.protocol === "https:" ? https : http;
    var req = lib.request(urlObj, { method: "GET", headers: Object.assign({ Accept: "application/json" }, headers || {}) }, function (up) {
      var b = "";
      up.on("data", function (c) { b += c; });
      up.on("end", function () {
        if (up.statusCode < 200 || up.statusCode >= 300) return resolve(null);
        try { resolve(JSON.parse(b)); } catch (e) { resolve(null); }
      });
    });
    req.on("error", function () { resolve(null); });
    req.setTimeout(8000, function () { req.destroy(); resolve(null); });
    req.end();
  });
}

function plexJson(plexPath) {
  var u;
  try { u = new URL(plexPath, PLEX_URL + "/"); } catch (e) { return Promise.resolve(null); }
  return httpJson(u, { "X-Plex-Token": PLEX_TOKEN });
}

function loadTrailerOverrides() {
  try {
    var p = path.join(DATA_DIR, "trailers.json");
    if (!fs.existsSync(p)) return {};
    return JSON.parse(fs.readFileSync(p, "utf8")) || {};
  } catch (e) { return {}; }
}

// Short-lived HMAC stream tokens let an HTML <video> element play an
// authenticated Plex part (which cannot send an Authorization header).
// Tokens are user-bound, path-bound and expire; the Plex token never leaves
// this process and no long-lived credential appears in a URL.
const STREAM_SECRET = crypto.randomBytes(32);
const STREAM_TTL_MS = Math.max(60000, parseInt(pick("TRAILER_STREAM_TTL_MS", "trailerStreamTtlMs", String(30 * 60 * 1000)), 10) || 30 * 60 * 1000);
function b64url(buf) { return Buffer.from(buf).toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""); }
function b64urlDecode(s) { return Buffer.from(String(s).replace(/-/g, "+").replace(/_/g, "/"), "base64"); }
function signStream(userId, plexPath) {
  var payload = JSON.stringify({ u: String(userId), p: String(plexPath), e: Date.now() + STREAM_TTL_MS });
  var body = b64url(payload);
  var mac = b64url(crypto.createHmac("sha256", STREAM_SECRET).update(body).digest());
  return body + "." + mac;
}
function verifyStream(token) {
  var parts = String(token || "").split(".");
  if (parts.length !== 2) return null;
  var expect = b64url(crypto.createHmac("sha256", STREAM_SECRET).update(parts[0]).digest());
  if (!safeEqual(expect, parts[1])) return null;
  try {
    var j = JSON.parse(b64urlDecode(parts[0]).toString("utf8"));
    if (!j || !j.p || !j.u) return null;
    if (Date.now() > Number(j.e)) return null;
    return j;
  } catch (e) { return null; }
}

// Like httpJson, but preserves the HTTP status so provider failures
// (bad key, rate limit, outage) can be classified instead of masked as
// "no trailer". data is null when the body was not valid JSON.
function httpJsonStatus(urlObj, headers) {
  return new Promise(function (resolve) {
    var lib = urlObj.protocol === "https:" ? https : http;
    var req = lib.request(urlObj, { method: "GET", headers: Object.assign({ Accept: "application/json" }, headers || {}) }, function (up) {
      var b = "";
      up.on("data", function (c) { b += c; });
      up.on("end", function () {
        var data = null;
        try { data = JSON.parse(b); } catch (e) { data = null; }
        resolve({ status: up.statusCode || 0, data: data });
      });
    });
    req.on("error", function () { resolve({ status: 0, data: null }); });
    req.setTimeout(8000, function () { req.destroy(); resolve({ status: 0, data: null }); });
    req.end();
  });
}

/**
 * Resolves an official trailer through TMDB.
 * Returns one of:
 *   { trailer: {...} }  – a verified official trailer
 *   { code: "..." }     – a classified failure (tmdb-auth, tmdb-rate-limited, network)
 *   null                – TMDB answered but no confident match/trailer exists
 */
async function tmdbLookup(item, showItem, typeHint, seasonIndex) {
  if (!TMDB_API_KEY) return { code: "trailer-source-not-configured" };
  var key = "api_key=" + encodeURIComponent(TMDB_API_KEY) + "&language=en-US";
  var imdb = guidOf(item, "imdb") || (showItem && guidOf(showItem, "imdb")) || "";
  var tmdbId = guidOf(item, "tmdb") || (showItem && guidOf(showItem, "tmdb")) || "";
  var isTv = typeHint === "show" || typeHint === "season" || typeHint === "episode" || (item && item.type === "episode");
  var wantTitle = (showItem && showItem.title) || (item && (item.grandparentTitle || item.title)) || "";
  var wantYear = parseInt((showItem && showItem.year) || (item && (item.year || String(item.originallyAvailableAt || "").slice(0, 4))) || 0, 10) || 0;

  function classify(st) {
    if (st === 401 || st === 403) return { code: "tmdb-auth" };
    if (st === 429) return { code: "tmdb-rate-limited" };
    if (st === 0) return { code: "network" };
    return { code: "tmdb-provider-error" };
  }

  var lookupId = "";
  // 1. Resolve by authoritative external id when available.
  if (tmdbId) lookupId = tmdbId;
  else if (imdb) {
    var found = await httpJsonStatus(new URL(TMDB_BASE + "/find/" + encodeURIComponent(imdb) + "?" + key + "&external_source=imdb_id"));
    if (found.status && (found.status < 200 || found.status >= 300)) return classify(found.status);
    if (found.data) {
      var arr = (isTv ? found.data.tv_results : found.data.movie_results) || [];
      if (!arr.length) arr = (found.data.movie_results || []).concat(found.data.tv_results || []);
      if (arr.length && arr[0].id) lookupId = String(arr[0].id);
    }
  }
  // 2. Fall back to a strict title+year search, rejecting weak matches.
  if (!lookupId) {
    var endpoint = isTv ? "/search/tv" : "/search/movie";
    var params = isTv
      ? "&query=" + encodeURIComponent(wantTitle) + (wantYear ? "&first_air_date_year=" + wantYear : "")
      : "&query=" + encodeURIComponent(wantTitle) + (wantYear ? "&year=" + wantYear : "");
    var sr = await httpJsonStatus(new URL(TMDB_BASE + endpoint + "?" + key + params));
    if (sr.status && (sr.status < 200 || sr.status >= 300)) return classify(sr.status);
    var res = (sr.data && sr.data.results) || [];
    var best = null;
    for (var i = 0; i < res.length; i++) {
      var r = res[i];
      var cYear = parseInt(String(r.release_date || r.first_air_date || "").slice(0, 4), 10) || 0;
      var conf = titleMatch(wantTitle, wantYear, r.title || r.name, cYear);
      if (conf >= 0.6 && (!best || conf > best.conf)) best = { conf: conf, id: r.id };
    }
    if (best) lookupId = String(best.id);
  }
  if (!lookupId) return null;

  var vids = await httpJsonStatus(new URL(TMDB_BASE + (isTv ? "/tv/" : "/movie/") + encodeURIComponent(lookupId) + "/videos?" + key));
  if (vids.status && (vids.status < 200 || vids.status >= 300)) return classify(vids.status);
  var v = pickTmdbVideo(vids.data, isTv ? seasonIndex : null);
  if (!v) return null;
  return {
    trailer: {
      kind: "youtube",
      videoId: v.key,
      title: v.name || "Official Trailer",
      tmdbId: lookupId,
      confidence: "tmdb"
    }
  };
}

// ---------------------------------------------------------------------------
// Direct YouTube Data API discovery (optional key, connector-side only).
// Used when Plex and TMDB do not yield a verified trailer. Search results are
// scored on title/year agreement, official-channel signals and duration; weak
// candidates are discarded rather than guessed.
// ---------------------------------------------------------------------------
const YT_SEARCH = "https://www.googleapis.com/youtube/v3/search";
const YT_VIDEOS = "https://www.googleapis.com/youtube/v3/videos";

async function youtubeLookup(item, showItem, typeHint, seasonIndex) {
  if (!YOUTUBE_API_KEY) return null;
  var isTv = typeHint === "show" || typeHint === "season" || typeHint === "episode";
  var title = (showItem && showItem.title) || (item && (item.grandparentTitle || item.title)) || "";
  var year = parseInt((showItem && showItem.year) || (item && item.year) || 0, 10) || 0;
  if (!title) return null;
  var q = title + (year ? " " + year : "") + (isTv && seasonIndex != null ? " season " + seasonIndex : "") + " official trailer";
  var url = YT_SEARCH + "?part=snippet&type=video&maxResults=8&videoEmbeddable=true&videoSyndicated=true&relevanceLanguage=en&q=" +
    encodeURIComponent(q) + "&key=" + encodeURIComponent(YOUTUBE_API_KEY);
  var sr = await httpJson(new URL(url));
  var items = (sr && sr.items) || [];
  if (!items.length) return null;
  var ids = items.map(function (x) { return x.id && x.id.videoId; }).filter(Boolean);
  if (!ids.length) return null;
  var vurl = YT_VIDEOS + "?part=snippet,contentDetails,status&id=" + ids.join(",") + "&key=" + encodeURIComponent(YOUTUBE_API_KEY);
  var vr = await httpJson(new URL(vurl));
  var byId = {};
  ((vr && vr.items) || []).forEach(function (v) { byId[v.id] = v; });
  var best = null;
  items.forEach(function (x) {
    var vid = x.id && x.id.videoId; if (!vid) return;
    var meta = byId[vid];
    if (meta && meta.status && meta.status.embeddable === false) return;
    var sn = (meta && meta.snippet) || x.snippet || {};
    var cand = {
      videoId: vid,
      title: sn.title || "",
      channel: sn.channelTitle || "",
      durationSec: meta && meta.contentDetails ? isoDurationSec(meta.contentDetails.duration) : 0
    };
    var score = ytScore(cand, title, year, isTv, seasonIndex);
    if (score <= 0) return;
    if (!best || score > best.score) best = { score: score, cand: cand };
  });
  if (!best || best.score < 45) return null;
  return { kind: "youtube", videoId: best.cand.videoId, title: best.cand.title, source: "youtube", confidence: "youtube-search", score: best.score };
}

async function resolveTrailer(ratingKey, typeHint) {
  var itemRes = await plexJson("/library/metadata/" + encodeURIComponent(ratingKey));
  var item = itemRes && itemRes.MediaContainer && itemRes.MediaContainer.Metadata && itemRes.MediaContainer.Metadata[0];
  if (!item) return { status: "none", reason: "metadata-unavailable" };

  var type = typeHint || item.type || "";
  var showItem = null, showKey = "";
  if (type === "episode" || type === "season") {
    showKey = String(item.grandparentRatingKey || item.parentRatingKey || "");
    if (showKey) {
      var sRes = await plexJson("/library/metadata/" + encodeURIComponent(showKey));
      showItem = sRes && sRes.MediaContainer && sRes.MediaContainer.Metadata && sRes.MediaContainer.Metadata[0];
    }
  }
  var seasonIndex = type === "season" ? item.index : (type === "episode" && item.parentIndex != null ? item.parentIndex : null);

  // Tier 0: an explicitly configured owner override always wins.
  var overrides = loadTrailerOverrides();
  var ovKeys = [String(ratingKey), showKey, "imdb:" + guidOf(item, "imdb"), "tmdb:" + guidOf(item, "tmdb")].filter(Boolean);
  for (var oi = 0; oi < ovKeys.length; oi++) {
    var ov = overrides[ovKeys[oi]];
    if (!ov) continue;
    if (typeof ov === "string") return { status: "ok", kind: "youtube", videoId: ov, title: "Official Trailer", source: "override" };
    if (ov.videoId) return { status: "ok", kind: "youtube", videoId: ov.videoId, title: ov.title || "Official Trailer", source: "override" };
    if (ov.url) return { status: "ok", kind: "mp4", url: ov.url, title: ov.title || "Official Trailer", source: "override" };
  }



  // Tier 1a: trailer extras on the item itself.
  var ex = await plexJson("/library/metadata/" + encodeURIComponent(ratingKey) + "/extras");
  var plexT = firstPlexTrailer(ex);
  if (plexT) {
    if (plexT.path) { plexT.partPath = plexT.path; delete plexT.path; }
    return Object.assign({ status: "ok", source: "plex-extras", year: item.year || (showItem && showItem.year) || null }, plexT);
  }

  // Tier 1b: trailer extras on the parent series / album.
  if (showKey) {
    var ex2 = await plexJson("/library/metadata/" + encodeURIComponent(showKey) + "/extras");
    var plexT2 = firstPlexTrailer(ex2);
    if (plexT2) {
      if (plexT2.path) { plexT2.partPath = plexT2.path; delete plexT2.path; }
      return Object.assign({ status: "ok", source: "plex-extras-series", year: (showItem && showItem.year) || null }, plexT2);
    }
  }

  // Tier 2: TMDB official trailers (requires an optional free key on this host).
  var tmdb = await tmdbLookup(item, showItem, type, seasonIndex);
  if (tmdb && tmdb.trailer) {
    return Object.assign({
      status: "ok",
      source: "tmdb",
      year: (showItem && showItem.year) || item.year || null,
      mediaTitle: (showItem && showItem.title) || item.title || ""
    }, tmdb.trailer);
  }
  var tmdbCode = (tmdb && tmdb.code) || "";

  // Tier 3: direct YouTube Data API search (optional key).
  var yt = await youtubeLookup(item, showItem, type, seasonIndex);
  if (yt) {
    return Object.assign({
      status: "ok",
      year: (showItem && showItem.year) || item.year || null,
      mediaTitle: (showItem && showItem.title) || item.title || ""
    }, yt);
  }

  // Classified failure: never report "no trailer" when a provider was
  // unconfigured, rejected the credential or was unreachable.
  var reason;
  if (!TMDB_API_KEY && !YOUTUBE_API_KEY) reason = "trailer-source-not-configured";
  else if (tmdbCode) reason = tmdbCode;
  else reason = "no-official-trailer";
  return { status: "none", reason: reason };
}

// ---- Media Availability System (MAS) --------------------------------------
// Availability is computed asynchronously with bounded concurrency and a
// timeout, grouped by media version and part. A version is only "complete"
// when every mandatory part is confirmed readable. Unknown stays unknown.
var AVAIL_TTL_MS = 30000;
var AVAIL_CACHE_MAX = 400;
var AVAIL_CONCURRENCY = 4;
var AVAIL_PART_TIMEOUT_MS = 4000;
var availCache = new Map();
var availInflight = new Map();

function checkPathAsync(file) {
  return new Promise(function (resolve) {
    var settled = false;
    var timer = setTimeout(function () {
      if (settled) return; settled = true; resolve("timeout");
    }, AVAIL_PART_TIMEOUT_MS);
    fs.promises.access(file, fs.constants.R_OK).then(function () {
      if (settled) return; settled = true; clearTimeout(timer); resolve("available");
    }, function (err) {
      if (settled) return; settled = true; clearTimeout(timer);
      var code = (err && err.code) || "";
      if (code === "EACCES" || code === "EPERM") resolve("permission-denied");
      else if (code === "ENOENT" || code === "ENOTDIR" || code === "EINVAL") resolve("missing");
      else if (code === "ETIMEDOUT" || code === "EBUSY" || code === "EAGAIN" || code === "ENOTREADY") resolve("timeout");
      else resolve("unknown");
    });
  });
}

function sourceLabel(file) {
  var s = String(file || "");
  var drive = s.match(/^([A-Za-z]:)[\\/]/);
  if (drive) return drive[1].toUpperCase() + "\\";
  var share = s.match(/^(\\\\[^\\]+\\[^\\]+)/);
  if (share) return share[1];
  if (s.charAt(0) === "/") return "/";
  return "local";
}

async function mapLimited(items, limit, fn) {
  var out = new Array(items.length);
  var next = 0;
  async function worker() {
    while (true) {
      var i = next++;
      if (i >= items.length) return;
      out[i] = await fn(items[i], i);
    }
  }
  var workers = [];
  for (var w = 0; w < Math.min(limit, items.length); w++) workers.push(worker());
  await Promise.all(workers);
  return out;
}

function summarizeAvailability(versions) {
  var allParts = [];
  versions.forEach(function (v) { v.parts.forEach(function (p) { allParts.push(p); }); });
  if (!versions.length) return { status: "unknown", reason: "no-media-parts" };
  var complete = versions.filter(function (v) { return v.complete; });
  var anyAvailablePart = allParts.some(function (p) { return p.state === "available"; });
  var allDefinitelyMissing = allParts.length > 0 && allParts.every(function (p) { return p.state === "missing"; });
  var allTimedOut = allParts.length > 0 && allParts.every(function (p) { return p.state === "timeout"; });
  var status;
  var reason = "";
  if (complete.length > 0) {
    status = "available";
    if (complete.length < versions.length) reason = "available-alternative-version";
  } else if (allDefinitelyMissing) {
    status = "unavailable";
    reason = "all-versions-missing";
  } else if (anyAvailablePart) {
    status = "partial";
    reason = "no-complete-version";
  } else if (allTimedOut) {
    status = "unknown";
    reason = "storage-timeout";
  } else {
    status = "unknown";
    reason = "storage-unverified";
  }
  return {
    status: status,
    reason: reason,
    counts: {
      versions: versions.length,
      completeVersions: complete.length,
      parts: allParts.length,
      availableParts: allParts.filter(function (p) { return p.state === "available"; }).length
    }
  };
}

async function computeAvailability(key) {
  var itemRes = await plexJson("/library/metadata/" + encodeURIComponent(key));
  var item = itemRes && itemRes.MediaContainer && itemRes.MediaContainer.Metadata && itemRes.MediaContainer.Metadata[0];
  if (!item) return { status: "unknown", reason: "metadata-unavailable", checkedAt: new Date().toISOString() };
  var media = item.Media || [];
  if (!media.length) return { status: "unknown", reason: "no-media-versions", checkedAt: new Date().toISOString() };

  var versions = [];
  for (var mi = 0; mi < media.length; mi++) {
    var m = media[mi] || {};
    var rawParts = m.Part || [];
    var parts = rawParts.map(function (p, pi) {
      return { index: pi, file: String((p && p.file) || "") };
    });
    versions.push({
      index: mi,
      id: String(m.id || ""),
      container: String(m.container || ""),
      videoResolution: String(m.videoResolution || ""),
      parts: parts,
      source: sourceLabel(parts.length ? parts[0].file : ""),
      complete: false,
      state: "unknown"
    });
  }

  var flat = [];
  versions.forEach(function (v) { v.parts.forEach(function (p) { flat.push({ version: v, part: p }); }); });
  await mapLimited(flat, AVAIL_CONCURRENCY, async function (entry) {
    entry.part.state = entry.part.file ? await checkPathAsync(entry.part.file) : "unknown";
    entry.part.file = undefined;
    return true;
  });

  versions.forEach(function (v) {
    var states = v.parts.map(function (p) { return p.state; });
    v.complete = states.length > 0 && states.every(function (s) { return s === "available"; });
    if (v.complete) v.state = "available";
    else if (states.some(function (s) { return s === "available"; })) v.state = "partial";
    else if (states.length && states.every(function (s) { return s === "missing"; })) v.state = "unavailable";
    else v.state = "unknown";
  });

  var summary = summarizeAvailability(versions);
  return {
    status: summary.status,
    reason: summary.reason,
    versions: versions,
    counts: summary.counts,
    checkedAt: new Date().toISOString()
  };
}

function availabilityHandler(req, res, origin, user) {
  if (!PLEX_TOKEN) return json(res, 503, { status: "unconfigured", reason: "plex-token-missing" }, origin);
  var u;
  try { u = new URL(req.url, "http://127.0.0.1"); } catch (e) { return json(res, 400, { error: "invalid request" }, origin); }
  var key = String(u.searchParams.get("key") || "");
  if (!/^\d{1,18}$/.test(key)) return json(res, 400, { error: "invalid key" }, origin);

  var hit = availCache.get(key);
  if (hit && Date.now() - hit.at < AVAIL_TTL_MS) {
    return json(res, 200, Object.assign({}, hit.payload, { cached: true }), origin);
  }
  if (availInflight.has(key)) {
    return availInflight.get(key).then(function (payload) {
      json(res, 200, Object.assign({}, payload, { cached: false }), origin);
    });
  }
  var p = computeAvailability(key).catch(function () {
    return { status: "unknown", reason: "connector-error", checkedAt: new Date().toISOString() };
  }).then(function (payload) {
    availCache.set(key, { at: Date.now(), payload: payload });
    if (availCache.size > AVAIL_CACHE_MAX) availCache.delete(availCache.keys().next().value);
    availInflight.delete(key);
    return payload;
  });
  availInflight.set(key, p);
  p.then(function (payload) {
    json(res, 200, Object.assign({}, payload, { cached: false }), origin);
  });
}

function trailerHandler(req, res, ratingKey, typeHint, origin, user) {
  var userId = (user && user.id) || "";
  if (!PLEX_TOKEN) return json(res, 503, { status: "unconfigured", reason: "plex-token-missing" }, origin);
  if (!/^\d{1,18}$/.test(String(ratingKey || ""))) return json(res, 400, { status: "error", reason: "invalid-key" }, origin);
  var tHint = String(typeHint || "").toLowerCase().replace(/[^a-z]/g, "").slice(0, 12);
  // The configuration signature keeps results produced before a provider was
  // configured from masking that provider afterwards.
  var cfgSig = (TMDB_API_KEY ? "t" : "-") + (YOUTUBE_API_KEY ? "y" : "-");
  var cacheKey = String(ratingKey) + ":" + tHint + ":" + cfgSig;
  function present(payload) {
    if (payload && payload.status === "ok" && payload.partPath) {
      var out = Object.assign({}, payload);
      out.url = "/plex/stream/" + signStream(userId, out.partPath);
      delete out.partPath;
      return out;
    }
    return payload;
  }
  var hit = trailerCache.get(cacheKey);
  var now = Date.now();
  if (hit && now - hit.at < hit.ttl) {
    // A negative result produced while no provider was configured must be
    // revalidated once a provider becomes available.
    var staleSource = hit.payload && hit.payload.reason === "trailer-source-not-configured" && (TMDB_API_KEY || YOUTUBE_API_KEY);
    if (!staleSource) return json(res, 200, present(hit.payload), origin);
    trailerCache.delete(cacheKey);
  }
  if (trailerInflight.has(cacheKey)) {
    return trailerInflight.get(cacheKey).then(function (payload) {
      json(res, 200, present(payload), origin);
    });
  }
  var p = resolveTrailer(String(ratingKey), tHint).catch(function () {
    return { status: "none", reason: "resolver-error" };
  }).then(function (payload) {
    var ttl = payload && payload.status === "ok" ? TRAILER_FOUND_MS : TRAILER_NONE_MS;
    trailerCache.set(cacheKey, { at: Date.now(), ttl: ttl, payload: payload });
    if (trailerCache.size > TRAILER_CACHE_MAX) trailerCache.delete(trailerCache.keys().next().value);
    trailerInflight.delete(cacheKey);
    return payload;
  });
  trailerInflight.set(cacheKey, p);
  p.then(function (payload) { json(res, 200, present(payload), origin); }, function () {
    json(res, 200, { status: "none", reason: "resolver-error" }, origin);
  });
}

function localStatus(req, res) {
  var key = req.headers["x-plexla-management"] || "";
  if (!MANAGEMENT_KEY || !safeEqual(key, MANAGEMENT_KEY)) return json(res, 403, { ok: false, error: "forbidden" });
  plexHealth().then(function (h) {
    json(res, 200, {
      ok: true,
      version: VERSION,
      uptimeSec: Math.round((Date.now() - STARTED) / 1000),
      bind: BIND,
      port: PORT,
      plex: { upstream: h.upstream, latencyMs: h.latencyMs },
      configured: {
        plexToken: !!PLEX_TOKEN,
        supabase: !!(SUPABASE_URL && SUPABASE_ANON),
        managementKey: !!MANAGEMENT_KEY,
        mediaAccess: MEDIA_ALL ? "all" : MEDIA_LIST.length + " allowed account(s)",
        publicHostname: PUBLIC_HOSTNAME || "",
        trailerSource: (TMDB_API_KEY && YOUTUBE_API_KEY) ? "plex+tmdb+youtube" : TMDB_API_KEY ? "plex+tmdb" : YOUTUBE_API_KEY ? "plex+youtube" : "plex+override",
        trailerSources: { plex: !!PLEX_TOKEN, tmdb: !!TMDB_API_KEY, youtubeDataApi: !!YOUTUBE_API_KEY },
        trailerCache: trailerCache.size
      }
    });
  });
}

var server = http.createServer(function (req, res) {
  var origin = req.headers.origin || "";
  if (req.method === "OPTIONS") {
    var ch = cors(origin);
    res.writeHead(204, ch);
    return res.end();
  }
  if (!req.url || req.url.length > 8192) return json(res, 414, { error: "request uri too long" }, origin);

  var pathOnly = req.url.split("?")[0] || "/";
  if (pathOnly.indexOf("/plex") === 0) pathOnly = pathOnly.slice(5) || "/";

  if (pathOnly === "/local/status") return localStatus(req, res);

  // Signed trailer stream: the HMAC token is the authorization, so an HTML
  // <video> element can play and seek without an Authorization header.
  if (pathOnly.indexOf("/stream/") === 0) {
    var stok = pathOnly.slice("/stream/".length);
    var grant = verifyStream(stok);
    if (!grant) return json(res, 403, { error: "invalid or expired stream token" }, origin);
    if (!/^\/library\/parts\/[A-Za-z0-9._-]+\/[A-Za-z0-9._-]+$/.test(grant.p)) return json(res, 400, { error: "invalid stream path" }, origin);
    return proxy(req, res, grant.p, origin);
  }

  if (req.method !== "GET") return json(res, 405, { error: "method not allowed" }, origin);

  if (!SUPABASE_URL || !SUPABASE_ANON) return json(res, 503, { ok: false, error: "connector not configured", upstream: "unconfigured" }, origin);

  var auth = req.headers.authorization || "";
  var token = auth.indexOf("Bearer ") === 0 ? auth.slice(7) : "";
  verifySupabase(token).then(function (user) {
    if (!user) return json(res, 401, { error: "authentication required" }, origin);
    if (pathOnly === "/activity/network") return activityNetworkReply(req, res, origin, token);
    if (!userAllowed(user)) return json(res, 403, { error: "not authorized" }, origin);

    if (pathOnly === "/health") {
      plexHealth().then(function (h) {
        json(res, 200, {
          ok: h.ok,
          upstream: h.upstream,
          latencyMs: h.latencyMs,
          auth: "ok",
          bridge: "ok",
          version: VERSION,
          at: Date.now()
        }, origin);
      });
      return;
    }

    // Cinematic Trailer Experience: authenticated, cached official-trailer resolution.
    if (pathOnly === "/availability") {
      return availabilityHandler(req, res, origin, user);
    }
    if (pathOnly === "/trailer") {
      var tq = {};
      try { new URL(req.url, "http://x").searchParams.forEach(function (v, k) { tq[k] = v; }); } catch (e) {}
      return trailerHandler(req, res, tq.key || "", tq.type || "", origin, user);
    }

    if (!pathAllowed(pathOnly)) return json(res, 403, { error: "endpoint not permitted" }, origin);
    var upstreamPath = req.url.indexOf("/plex") === 0 ? req.url.slice(5) : req.url;
    var activityAuth = { user: user, token: token };

    // A new transcode start releases the session this connector previously held
    // for the same media, so replaying a title does not need a free slot first.
    if (/^\/video\/:\/transcode\/universal\/start\.[A-Za-z0-9]+$/.test(pathOnly)) {
      var tq2 = new URL(req.url, "http://x").searchParams;
      return releaseStaleTranscode(pathOnly, tq2).then(function () {
        proxy(req, res, upstreamPath, origin, activityAuth);
      }).catch(function () { proxy(req, res, upstreamPath, origin, activityAuth); });
    }
    return proxy(req, res, upstreamPath, origin, activityAuth);
  }).catch(function () {
    json(res, 401, { error: "authentication required" }, origin);
  });
});

server.on("error", function (e) {
  console.error("[connector] listen error:", e.message);
  process.exitCode = 1;
});
server.listen(PORT, BIND, function () {
  console.log("[connector] PLEXLA Media Server Connector v" + VERSION);
  console.log("[connector] listening on " + BIND + ":" + PORT);
  console.log("[connector] plex target:", PLEX_URL);
  console.log("[connector] plex token:", PLEX_TOKEN ? "set" : "MISSING");
  console.log("[connector] supabase verification:", SUPABASE_URL && SUPABASE_ANON ? "configured" : "MISSING");
  console.log("[connector] origin:", SEVT_ORIGIN, "| access:", MEDIA_ALL ? "all registered" : MEDIA_LIST.length + " account(s)");
  console.log("[connector] config:", CONFIG_PATH);
});
function shutdown(sig) {
  console.log("[connector] shutting down (" + sig + ")");
  server.close(function () { process.exit(0); });
  setTimeout(function () { process.exit(0); }, 4000).unref();
}
process.on("SIGINT", function () { shutdown("SIGINT"); });
process.on("SIGTERM", function () { shutdown("SIGTERM"); });
