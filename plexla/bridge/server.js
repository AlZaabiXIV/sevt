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
const { URL } = require("url");

const VERSION = "2.0.1";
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
    return JSON.parse(fs.readFileSync(CONFIG_PATH, "utf8"));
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
    "Access-Control-Allow-Headers": "Authorization, Accept, Range, Content-Type",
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
  /^\/library\/metadata\/\d+\/(thumb|art)(\/\d+)?$/,
  /^\/library\/onDeck$/,
  /^\/library\/recentlyAdded$/,
  /^\/hubs\/search$/,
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
function proxy(req, res, plexPath, origin) {
  var target;
  try { target = new URL(plexPath, PLEX_URL + "/"); } catch (e) { return json(res, 400, { error: "invalid request path" }, origin); }
  var lib = target.protocol === "https:" ? https : http;
  var headers = { host: target.host, "X-Plex-Token": PLEX_TOKEN, accept: req.headers.accept || "application/json" };
  FORWARD_HEADERS.forEach(function (h) { if (req.headers[h]) headers[h] = req.headers[h]; });
  var upstream = lib.request(target, { method: "GET", headers: headers }, function (up) {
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
        publicHostname: PUBLIC_HOSTNAME || ""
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

  if (req.method !== "GET") return json(res, 405, { error: "method not allowed" }, origin);

  if (!SUPABASE_URL || !SUPABASE_ANON) return json(res, 503, { ok: false, error: "connector not configured", upstream: "unconfigured" }, origin);

  var auth = req.headers.authorization || "";
  var token = auth.indexOf("Bearer ") === 0 ? auth.slice(7) : "";
  verifySupabase(token).then(function (user) {
    if (!user) return json(res, 401, { error: "authentication required" }, origin);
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

    if (!pathAllowed(pathOnly)) return json(res, 403, { error: "endpoint not permitted" }, origin);
    var upstreamPath = req.url.indexOf("/plex") === 0 ? req.url.slice(5) : req.url;
    return proxy(req, res, upstreamPath, origin);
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
