#!/usr/bin/env python3
"""SEVT Speech Server v2.0.0 — private recognition service for the Media PC.

Python + aiohttp + Vosk. HTTPS/WSS is terminated by the existing Caddy proxy;
this process binds to loopback only. Account tokens are exchanged for a
single-use 60-second ticket; audio is never stored. In production, development
authentication and mock recognition are refused.
"""
import asyncio, base64, hashlib, hmac, json, os, secrets, sys, time
from aiohttp import web, WSMsgType, ClientSession

try:
    from vosk import Model, KaldiRecognizer, SetLogLevel
except Exception:
    Model = None

VERSION = "2.0.0"
PORT = int(os.environ.get("PORT", "8781"))
HOST = os.environ.get("HOST", "127.0.0.1")
DEV_AUTH = os.environ.get("DEV_AUTH") == "1"
TICKET_SECRET = os.environ.get("TICKET_SECRET") or ("dev-secret" if DEV_AUTH else "")
ALLOWED = [o.strip() for o in os.environ.get("ALLOWED_ORIGINS", "https://alzaabixiv.github.io").split(",") if o.strip()]
SUPABASE_URL = os.environ.get("SUPABASE_URL", "https://hambdrilihbarknynxic.supabase.co").rstrip("/")
SUPABASE_ANON = os.environ.get("SUPABASE_ANON", "")
VOSK_MODEL = os.environ.get("VOSK_MODEL", os.path.join(os.path.dirname(__file__), "models", "vosk-model-small-en-us-0.15"))
MAX_PER_USER = int(os.environ.get("MAX_SESSIONS_PER_USER", "2"))
MAX_TOTAL = int(os.environ.get("MAX_SESSIONS", "8"))
TICKET_TTL_MS = int(os.environ.get("TICKET_TTL_MS", "60000"))
MAX_FRAME = int(os.environ.get("MAX_FRAME", "65536"))

MODEL = None
RECOGNIZER_KIND = "unavailable"
MODEL_INFO = ""
if Model is not None and os.path.isdir(VOSK_MODEL):
    try:
        SetLogLevel(-1)
        MODEL = Model(VOSK_MODEL)
        RECOGNIZER_KIND = "vosk"
        MODEL_INFO = VOSK_MODEL
    except Exception as e:
        print("[sevt-speech] model load failed:", e, file=sys.stderr)
if RECOGNIZER_KIND == "unavailable" and DEV_AUTH:
    RECOGNIZER_KIND = "mock"

sessions_by_user = {}
session_total = 0
used_tickets = {}
lock = asyncio.Lock()

def b64u(b):
    return base64.urlsafe_b64encode(b).rstrip(b"=").decode()

def sign(body):
    return b64u(hmac.new(TICKET_SECRET.encode(), body.encode(), hashlib.sha256).digest())

def make_ticket(uid, device):
    payload = {"uid": str(uid), "dev": str(device or ""), "exp": int(time.time() * 1000) + TICKET_TTL_MS, "n": secrets.token_hex(8)}
    body = b64u(json.dumps(payload, separators=(",", ":")).encode())
    return body + "." + sign(body), payload

def read_ticket(ticket):
    if not ticket or "." not in ticket:
        return None
    body, sig = ticket.rsplit(".", 1)
    expect = sign(body)
    if len(sig) != len(expect) or not hmac.compare_digest(sig, expect):
        return None
    try:
        payload = json.loads(base64.urlsafe_b64decode(body + "=" * (-len(body) % 4)))
    except Exception:
        return None
    if not payload.get("exp") or int(time.time() * 1000) > int(payload["exp"]):
        return None
    return payload

def origin_ok(request):
    origin = request.headers.get("Origin", "")
    if not origin:
        return DEV_AUTH
    return origin in ALLOWED

def cors_headers():
    return {"Access-Control-Allow-Origin": ALLOWED[0] if ALLOWED else "null",
            "Access-Control-Allow-Headers": "authorization, content-type",
            "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
            "Cache-Control": "no-store"}

async def verify_user(request):
    auth = request.headers.get("Authorization", "")
    token = auth[7:].strip() if auth.lower().startswith("bearer ") else ""
    if not token:
        return None
    if DEV_AUTH and token.startswith("dev:"):
        uid = token[4:].strip()
        return uid or None
    if not SUPABASE_ANON:
        return None
    try:
        async with ClientSession() as s:
            async with s.get(SUPABASE_URL + "/auth/v1/user", headers={"apikey": SUPABASE_ANON, "Authorization": "Bearer " + token}) as r:
                if r.status != 200:
                    return None
                u = await r.json()
                return str(u["id"]) if u.get("id") else None
    except Exception:
        return None

async def health(request):
    return web.json_response({"ok": RECOGNIZER_KIND == "vosk" or (DEV_AUTH and RECOGNIZER_KIND == "mock"),
                              "version": VERSION, "recognizer": RECOGNIZER_KIND, "model": MODEL_INFO,
                              "sessions": session_total, "maxSessions": MAX_TOTAL}, headers=cors_headers())

async def options(request):
    return web.Response(status=204, headers=cors_headers())

async def ticket(request):
    if not origin_ok(request):
        return web.json_response({"error": "origin not allowed"}, status=403, headers=cors_headers())
    if not TICKET_SECRET:
        return web.json_response({"error": "server not configured"}, status=503, headers=cors_headers())
    uid = await verify_user(request)
    if not uid:
        return web.json_response({"error": "authentication required"}, status=401, headers=cors_headers())
    if sessions_by_user.get(uid, 0) >= MAX_PER_USER:
        return web.json_response({"error": "too many sessions"}, status=429, headers=cors_headers())
    try:
        body = await request.json()
    except Exception:
        body = {}
    t, payload = make_ticket(uid, body.get("device", ""))
    return web.json_response({"ticket": t, "expiresIn": TICKET_TTL_MS // 1000, "model": RECOGNIZER_KIND}, headers=cors_headers())

async def ws_handler(request):
    global session_total
    if not origin_ok(request):
        raise web.HTTPForbidden(text="origin not allowed")
    if RECOGNIZER_KIND == "unavailable":
        raise web.HTTPServiceUnavailable(text="recognizer unavailable")
    payload = read_ticket(request.query.get("ticket"))
    if not payload:
        raise web.HTTPUnauthorized(text="invalid ticket")
    async with lock:
        now = int(time.time() * 1000)
        for k in [k for k, v in used_tickets.items() if v < now]:
            used_tickets.pop(k, None)
        ticket_key = request.query.get("ticket")
        if ticket_key in used_tickets:
            raise web.HTTPUnauthorized(text="ticket already used")
        used_tickets[ticket_key] = int(payload["exp"])
        uid = str(payload["uid"])
        if sessions_by_user.get(uid, 0) >= MAX_PER_USER or session_total >= MAX_TOTAL:
            raise web.HTTPTooManyRequests(text="session limit")
        sessions_by_user[uid] = sessions_by_user.get(uid, 0) + 1
        session_total += 1

    ws = web.WebSocketResponse(max_msg_size=MAX_FRAME, heartbeat=30)
    await ws.prepare(request)
    rec = None
    if RECOGNIZER_KIND == "vosk":
        try:
            rec = KaldiRecognizer(MODEL, 16000)
        except Exception:
            rec = None
    await ws.send_json({"type": "ready", "recognizer": RECOGNIZER_KIND, "model": MODEL_INFO})
    try:
        async for msg in ws:
            if msg.type == WSMsgType.BINARY:
                if not rec:
                    continue
                if rec.AcceptWaveform(msg.data):
                    text = json.loads(rec.Result()).get("text", "")
                    if text:
                        await ws.send_json({"type": "transcript", "text": text, "isFinal": True})
                else:
                    partial = json.loads(rec.PartialResult()).get("partial", "")
                    if partial:
                        await ws.send_json({"type": "transcript", "text": partial, "isFinal": False})
            elif msg.type == WSMsgType.TEXT:
                try:
                    m = json.loads(msg.data)
                except Exception:
                    continue
                if m.get("type") == "ping":
                    await ws.send_json({"type": "pong", "at": int(time.time() * 1000)})
                elif m.get("type") == "stop":
                    await ws.close()
                elif m.get("type") == "test":
                    # Development-only mock recognizer; never available in production.
                    if DEV_AUTH and RECOGNIZER_KIND == "mock":
                        await ws.send_json({"type": "transcript", "text": str(m.get("text", ""))[:300], "isFinal": True, "simulated": True})
                    else:
                        await ws.send_json({"type": "error", "error": "test injection disabled"})
    finally:
        async with lock:
            n = max(0, sessions_by_user.get(uid, 1) - 1)
            if n:
                sessions_by_user[uid] = n
            else:
                sessions_by_user.pop(uid, None)
            session_total = max(0, session_total - 1)
        if rec is not None:
            try:
                rec.FinalResult()
            except Exception:
                pass
    return ws

app = web.Application()
app.router.add_get("/health", health)
app.router.add_post("/speech/ticket", ticket)
app.router.add_route("OPTIONS", "/{tail:.*}", options)
app.router.add_get("/speech/ws", ws_handler)

if __name__ == "__main__":
    print(f"[sevt-speech] v{VERSION} listening on {HOST}:{PORT} recognizer={RECOGNIZER_KIND}" + (f" model={MODEL_INFO}" if MODEL_INFO else ""))
    web.run_app(app, host=HOST, port=PORT, print=None)
