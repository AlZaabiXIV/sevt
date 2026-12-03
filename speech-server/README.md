# SEVT Speech Server v1.0.0

Private recognition service for the **MEDIA PC**. It runs beside — never inside — Plex, the PLEXLA Connector, Caddy and the AI backend.
It never stores ambient audio and never receives AI provider keys.

Status: **package prepared, not installed**. Nothing in this folder has been deployed to the Media PC.

## What it does

- `GET /health` — service, recognizer, model and session count.
- `POST /speech/ticket` — exchanges a Supabase access token (Bearer) for a 60-second, single-purpose ticket. Origin allow-list enforced.
- `WS /speech/ws?ticket=…` — ready event, PCM16 16 kHz mono audio frames, `partial`/`final` transcript events. Max frame 64 KB, 2 sessions per user, 8 total.
- Vosk model is loaded once from `VOSK_MODEL`. Without Vosk the server can run only with `DEV_AUTH=1` and a mock recognizer (tests); production refuses sessions.

## Files

| File | Purpose |
|---|---|
| `server.js` | service |
| `package.json` / `package-lock.json` | dependencies (`ws`; optional `vosk`) |
| `config.example.json` | configuration template (no secrets) |
| `healthcheck.js` | one-shot health check |
| `install.ps1` | **template** for a scheduled task (owner runs it) |
| `ROLLBACK.md` | rollback |

## MEDIA PC — prerequisites

- Windows 10/11, Node.js ≥ 18 (64-bit).
- **MEDIA PC — PowerShell (Administrator)**, install dependencies:

```powershell
cd C:\SEVT\speech-server
npm install --omit=dev
npm install vosk   # optional; required for real recognition
```

- Download the Apache-2.0 model **vosk-model-small-en-us-0.15** (~40 MB) from https://alphacephei.com/vosk/models and extract to
  `C:\SEVT\speech-server\models\vosk-model-small-en-us-0.15`.
- Generate a ticket secret locally (do not paste it into the repository):

```powershell
$bytes = New-Object byte[] 32
[Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($bytes)
[Convert]::ToHexString($bytes)
```

Set it only as an environment variable of the service.

## Configuration (environment variables)

| Variable | Meaning |
|---|---|
| `PORT` | internal port (default 8781) |
| `HOST` | bind address; keep `127.0.0.1` |
| `ALLOWED_ORIGINS` | comma list, e.g. `https://alzaabixiv.github.io` |
| `SUPABASE_URL` / `SUPABASE_ANON` | token verification (anon key only) |
| `TICKET_SECRET` | random 32-byte hex; required in production |
| `VOSK_MODEL` | absolute model folder |
| `MAX_SESSIONS`, `MAX_SESSIONS_PER_USER` | limits |
| `DEV_AUTH` | `1` only for local tests (accepts `dev:<uid>`, mock recognizer) |

## HTTPS / WSS via existing Caddy (proposal only)

Add a *separate* route; do not modify existing PLEXLA routes:

```
speech.plexla-sinistero.duckdns.org {
    reverse_proxy 127.0.0.1:8781
}
```

or, on the existing host, a path route:

```
handle_path /speech/* {
    reverse_proxy 127.0.0.1:8781
}
```

Caddy terminates TLS; the Node process stays loopback-only. No new router port forwarding is required if port 443 is already forwarded.
Configure the frontend "Central speech server address" as `https://<host>/speech` (or the dedicated host without `/speech`).

## Running without a console window

Use NSSM (recommended) or a Task Scheduler task with "Run whether user is logged on or not". Example with NSSM:

```powershell
nssm install SEVTSpeech "C:\Program Files\nodejs\node.exe" "C:\SEVT\speech-server\server.js"
nssm set SEVTSpeech AppEnvironmentExtra PORT=8781 HOST=127.0.0.1 ALLOWED_ORIGINS=https://alzaabixiv.github.io TICKET_SECRET=<secret> SUPABASE_ANON=<anon> VOSK_MODEL=C:\SEVT\speech-server\models\vosk-model-small-en-us-0.15
nssm start SEVTSpeech
```

Verify from the MEDIA PC:

```powershell
Invoke-RestMethod http://127.0.0.1:8781/health
```

Expected: `ok=true`, `recognizer=vosk`, `model` path, `sessions=0`.

## Update

1. Stop the service.
2. Replace `server.js` / dependencies from the new release.
3. Start, run health check.
4. If health fails, follow ROLLBACK.md.

## Frontend

Settings → AI → Speech Recognition Engine → **Central Speech Server**, enter the URL, tick **Remote microphone consent**, press On. The settings page shows connection result and the active engine.
