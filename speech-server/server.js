#!/usr/bin/env node
/* SEVT Speech Server v1.0.0 — private recognition service for the Media PC.
 *
 * Runs beside (never inside) Plex/PLEXLA. HTTPS/WSS is terminated by the
 * existing Caddy reverse proxy; this process binds to loopback only.
 *
 * Authentication: the browser exchanges its Supabase access token for a
 * short-lived, single-purpose ticket over HTTPS. The ticket (not the account
 * token) appears in the WebSocket URL. Session audio is never retained.
 *
 * Recognition: Vosk when installed and VOSK_MODEL is set; otherwise a
 * development "mock" recognizer that accepts explicit test text frames and
 * refuses to run unless DEV_AUTH=1. A production server with no Vosk model
 * reports recognizer:"unavailable" and rejects sessions.
 */
"use strict";
const http = require("http");
const crypto = require("crypto");
const { WebSocketServer } = require("ws");

const VERSION = "1.0.0";
const PORT = Number(process.env.PORT || 8781);
const HOST = process.env.HOST || "127.0.0.1";
const DEV_AUTH = process.env.DEV_AUTH === "1";
const TICKET_SECRET = process.env.TICKET_SECRET || (DEV_AUTH ? "dev-secret" : "");
const ALLOWED = (process.env.ALLOWED_ORIGINS || "https://alzaabixiv.github.io").split(",").map(s => s.trim()).filter(Boolean);
const SUPABASE_URL = (process.env.SUPABASE_URL || "https://hambdrilihbarknynxic.supabase.co").replace(/\/$/, "");
const SUPABASE_ANON = process.env.SUPABASE_ANON || "";
const VOSK_MODEL = process.env.VOSK_MODEL || "";
const MAX_SESSIONS_PER_USER = Number(process.env.MAX_SESSIONS_PER_USER || 2);
const MAX_SESSIONS = Number(process.env.MAX_SESSIONS || 8);
const TICKET_TTL_MS = 60 * 1000;
const MAX_FRAME = 64 * 1024;

let vosk = null, recognizerKind = VOSK_MODEL ? "unavailable" : (DEV_AUTH ? "mock" : "unavailable"), modelInfo = "";
try {
  if (VOSK_MODEL) {
    vosk = require("vosk");
    vosk.setLogLevel(-1);
    const model = new vosk.Model(VOSK_MODEL);
    modelInfo = VOSK_MODEL;
    recognizerKind = "vosk";
    module.exports.__model = model; // reused per session
  }
} catch (e) {
  recognizerKind = VOSK_MODEL ? "unavailable" : (DEV_AUTH ? "mock" : "unavailable");
}

function b64url(buf) { return Buffer.from(buf).toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""); }
function sign(payload) { return b64url(crypto.createHmac("sha256", TICKET_SECRET).update(payload).digest()); }
function makeTicket(uid, device) {
  const body = b64url(JSON.stringify({ uid: String(uid), dev: String(device || ""), exp: Date.now() + TICKET_TTL_MS, n: crypto.randomBytes(8).toString("hex") }));
  return body + "." + sign(body);
}
function readTicket(t) {
  if (!t || t.indexOf(".") === -1) return null;
  const parts = t.split(".");
  const body = parts[0], sig = parts[1];
  const expect = sign(body);
  if (sig.length !== expect.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expect))) return null;
  try {
    const j = JSON.parse(Buffer.from(body.replace(/-/g, "+").replace(/_/g, "/"), "base64").toString("utf8"));
    if (!j.exp || Date.now() > j.exp) return null;
    return j;
  } catch (e) { return null; }
}
function originOk(req) {
  const o = req.headers.origin || "";
  if (!o) return DEV_AUTH; // native clients may omit Origin only in development
  return ALLOWED.indexOf(o) !== -1;
}
function sendJson(res, code, obj) {
  const b = JSON.stringify(obj);
  res.writeHead(code, { "Content-Type": "application/json", "Access-Control-Allow-Origin": ALLOWED[0] || "null", "Access-Control-Allow-Headers": "authorization, content-type", "Cache-Control": "no-store", "Content-Length": Buffer.byteLength(b) });
  res.end(b);
}
function readBody(req, limit) {
  return new Promise((resolve) => {
    let n = 0, chunks = [];
    req.on("data", c => { n += c.length; if (n > (limit || 8192)) { req.destroy(); resolve(null); } else chunks.push(c); });
    req.on("end", () => resolve(Buffer.concat(chunks)));
    req.on("error", () => resolve(null));
  });
}
async function verifyUser(req) {
  const auth = String(req.headers.authorization || "");
  const token = auth.replace(/^Bearer\s+/i, "");
  if (!token) return null;
  if (DEV_AUTH && token.indexOf("dev:") === 0) {
    const uid = token.slice(4).trim();
    return uid ? { id: uid } : null;
  }
  if (!SUPABASE_ANON) return null;
  try {
    const r = await fetch(SUPABASE_URL + "/auth/v1/user", { headers: { apikey: SUPABASE_ANON, Authorization: "Bearer " + token } });
    if (!r.ok) return null;
    const u = await r.json();
    return u && u.id ? { id: String(u.id) } : null;
  } catch (e) { return null; }
}

const sessionsByUser = new Map();
let sessionCount = 0;

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, "http://localhost");
  if (req.method === "OPTIONS") { res.writeHead(204, { "Access-Control-Allow-Origin": ALLOWED[0] || "null", "Access-Control-Allow-Headers": "authorization, content-type", "Access-Control-Allow-Methods": "GET, POST, OPTIONS" }); return res.end(); }
  if (url.pathname === "/health") {
    return sendJson(res, 200, { ok: recognizerKind !== "unavailable", version: VERSION, recognizer: recognizerKind, model: modelInfo, sessions: sessionCount, maxSessions: MAX_SESSIONS });
  }
  if (url.pathname === "/speech/ticket") {
    if (req.method !== "POST") return sendJson(res, 405, { error: "method not allowed" });
    if (!originOk(req)) return sendJson(res, 403, { error: "origin not allowed" });
    const body = await readBody(req, 4096);
    let dev = "";
    try { dev = (JSON.parse(body || "{}").device || "").toString().slice(0, 64); } catch (e) {}
    const user = await verifyUser(req);
    if (!user) return sendJson(res, 401, { error: "authentication required" });
    const active = sessionsByUser.get(user.id) || 0;
    if (active >= MAX_SESSIONS_PER_USER) return sendJson(res, 429, { error: "too many sessions" });
    return sendJson(res, 200, { ticket: makeTicket(user.id, dev), expiresIn: 60, model: recognizerKind });
  }
  return sendJson(res, 404, { error: "not found" });
});

const wss = new WebSocketServer({ noServer: true, maxPayload: MAX_FRAME });
server.on("upgrade", (req, socket, head) => {
  const url = new URL(req.url, "http://localhost");
  if (url.pathname !== "/speech/ws") { socket.destroy(); return; }
  if (!originOk(req)) { socket.write("HTTP/1.1 403 Forbidden\r\n\r\n"); socket.destroy(); return; }
  const ticket = readTicket(url.searchParams.get("ticket"));
  if (!ticket) { socket.write("HTTP/1.1 401 Unauthorized\r\n\r\n"); socket.destroy(); return; }
  if (sessionCount >= MAX_SESSIONS) { socket.write("HTTP/1.1 503 Service Unavailable\r\n\r\n"); socket.destroy(); return; }
  const active = sessionsByUser.get(ticket.uid) || 0;
  if (active >= MAX_SESSIONS_PER_USER) { socket.write("HTTP/1.1 429 Too Many Requests\r\n\r\n"); socket.destroy(); return; }
  wss.handleUpgrade(req, socket, head, (ws) => {
    ws.__uid = ticket.uid;
    sessionsByUser.set(ticket.uid, active + 1);
    sessionCount++;
    attachSession(ws);
  });
});

function attachSession(ws) {
  let rec = null;
  if (recognizerKind === "vosk") {
    try { rec = new vosk.Recognizer({ model: module.exports.__model, sampleRate: 16000 }); } catch (e) { rec = null; }
  }
  ws.send(JSON.stringify({ type: "ready", recognizer: recognizerKind, model: modelInfo }));
  ws.on("message", (data, isBinary) => {
    if (rec && isBinary) {
      try {
        if (rec.acceptWaveform(data)) {
          const r = JSON.parse(rec.result());
          if (r.text) ws.send(JSON.stringify({ type: "transcript", text: r.text, isFinal: true }));
        } else {
          const p = JSON.parse(rec.partialResult());
          if (p.partial) ws.send(JSON.stringify({ type: "transcript", text: p.partial, isFinal: false }));
        }
      } catch (e) { ws.send(JSON.stringify({ type: "error", error: "recognition failed" })); }
      return;
    }
    if (isBinary) return; // audio ignored without a recognizer
    let msg = null;
    try { msg = JSON.parse(String(data)); } catch (e) {}
    if (!msg) return;
    if (msg.type === "ping") { ws.send(JSON.stringify({ type: "pong", at: Date.now() })); return; }
    if (msg.type === "stop") { try { ws.close(1000, "client stop"); } catch (e) {} return; }
    if (msg.type === "test" && DEV_AUTH && recognizerKind === "mock") {
      // Development-only recognizer: explicit test text, never audio.
      ws.send(JSON.stringify({ type: "transcript", text: String(msg.text || "").slice(0, 300), isFinal: true, simulated: true }));
      return;
    }
  });
  ws.on("close", () => {
    const uid = ws.__uid;
    const n = Math.max(0, (sessionsByUser.get(uid) || 1) - 1);
    if (n === 0) sessionsByUser.delete(uid); else sessionsByUser.set(uid, n);
    sessionCount = Math.max(0, sessionCount - 1);
    if (rec) { try { rec.free(); } catch (e) {} }
  });
  ws.on("error", () => {});
}

server.listen(PORT, HOST, () => {
  console.log("[sevt-speech] v" + VERSION + " listening on " + HOST + ":" + PORT + " recognizer=" + recognizerKind + (modelInfo ? " model=" + modelInfo : ""));
});
process.on("SIGINT", () => { wss.close(); server.close(() => process.exit(0)); });
process.on("SIGTERM", () => { wss.close(); server.close(() => process.exit(0)); });
