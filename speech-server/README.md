# SEVT Speech Server v2.0.0 (Windows, Python + Vosk)

Private speech-recognition service for the **MEDIA PC**. Runs beside — never inside — Plex, the PLEXLA Connector and Caddy.
It binds to `127.0.0.1:8781`; TLS is terminated by the existing Caddy proxy. Audio is never stored.

**Status: package complete and tested on the development machine; not installed on the Media PC.**

## Components

| File | Purpose |
|---|---|
| `server.py` | aiohttp HTTP + WebSocket service, Vosk recognition |
| `requirements.txt` | pinned `vosk==0.3.45`, `aiohttp==3.14.5` |
| `download-model.ps1` | downloads the official Apache-2.0 model and verifies SHA-256 |
| `install.ps1` | venv, dependencies, model, secrets, scheduled task |
| `run-speech.cmd` | service environment wrapper (no secrets in git) |
| `healthcheck.py` | one-shot health check |
| `uninstall.ps1` / `ROLLBACK.md` | removal and rollback |
| `config.example.json` | reference values (no secrets) |

## Model

`vosk-model-small-en-us-0.15` — Apache-2.0, 39.3 MB zip / 68 MB extracted, English (en-US), 16 kHz.
Source: https://alphacephei.com/vosk/models
ZIP SHA-256: `30f26242c4eb449f948e42cb302dd7a686cb29a3423a8367f99ff41780942498`
The server needs the extracted folder; `download-model.ps1` verifies the archive before extraction.
A gzip tar archive of the same model is also published for the browser engine (`speech-models/`), SHA-256
`5afb035f49f1bfb87b90aef0e0bb48be2127e897f7aad8aa3992efe8d63f7323`.

## MEDIA PC — installation (requires owner approval)

**MEDIA PC — PowerShell (Administrator)**

```powershell
# 1. Copy this folder to C:\SEVT\speech-server
cd C:\SEVT\speech-server
# 2. Install (public anon key only; never the service-role key)
.\install.ps1 -SupabaseAnon "<public anon key>" -Origin "https://alzaabixiv.github.io"
# 3. Start
Start-ScheduledTask SEVTSpeech
# 4. Verify
.\.venv\Scripts\python.exe healthcheck.py
```

Expected health: `ok=true`, `recognizer=vosk`, `model=C:\SEVT\speech-server\models\vosk-model-small-en-us-0.15`.

The installer creates machine environment variables `SEVT_SPEECH_TICKET_SECRET`, `SEVT_SPEECH_SUPABASE_ANON`, `SEVT_SPEECH_ORIGIN`.
They are read by `run-speech.cmd`; the random ticket secret is never written to the repository or frontend.

## Production mode

With `DEV_AUTH` unset:

- `dev:` tokens are rejected.
- `{type:"test"}` text injection returns `test injection disabled` (Vosk mode).
- If the model cannot load, `recognizer=unavailable`, `/health` reports `ok=false`, and WebSocket sessions are refused.
- Audio frames must be PCM16 16 kHz mono, max 64 KB.
- Tickets are single-use, HMAC-SHA256 signed, expire in 60 s, and are bound to the authenticated account.
- Origin allow-list and per-user/total session limits are enforced.

## Caddy (proposal — do not overwrite the existing config)

Inside the existing site block (path preserved; do **not** use `handle_path`):

```
handle /speech/* {
    reverse_proxy 127.0.0.1:8781
}
```

Validate with `caddy validate --config <Caddyfile>`. Reload with `caddy reload` if the admin endpoint is enabled; otherwise restart the
existing Caddy task/service (documented in ROLLBACK.md). No new port forwarding is required; 8781 stays loopback-only.

## Frontend

Settings → AI → Speech Recognition Engine → **Central Speech Server**, URL `https://plexla-sinistero.duckdns.org/speech`, tick the
device-local remote consent, press On. Only the approved host/path is accepted by the frontend.

## Health and recovery

`GET /health` returns recognizer, model path, session counts. The service restarts via the scheduled task; the browser retries with
bounded backoff (1/2/4 s, max three attempts) and reports “Central speech server unavailable” without looping.
