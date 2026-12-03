# Stage 02A — Secure AI Backend Deployment (Corrected)

Project: `hambdrilihbarknynxic` (the existing SEVT Supabase project).
Repository: `F:\My_Projects\SEVT` (verified current working copy).
Frontend origin: `https://alzaabixiv.github.io` (browser origin; `/sevt/` is a path, not part of the origin).

This guide supersedes `STAGE02_DEPLOYMENT.md`. The earlier key-generation command was wrong:
it generated 64 bytes / 128 hex characters with a non-cryptographic generator. The Edge
Function requires **32 bytes / 64 lowercase hex characters** for AES-256-GCM.

Do not rerun migrations 0002 or 0003. Do not create a second Supabase project. Do not
regenerate `AI_ENCRYPTION_KEY` after credentials are saved.

---

## A. MAIN PC — SUPABASE DASHBOARD (SQL Editor)

**Application:** browser, Supabase dashboard. **Admin:** project owner. **Operation:** modifies database schema.

1. Open the existing project and confirm the reference is `hambdrilihbarknynxic`.
2. Open SQL Editor and run `supabase/migrations/0004_ai_credentials.sql`.
3. Verify with:

```sql
select tablename, rowsecurity from pg_tables where tablename='ai_credentials';
select policyname, cmd from pg_policies where tablename='ai_credentials';
```

Expected: one table, `rowsecurity = true`, **zero policies**.

4. Verify direct client denial from MAIN PC — POWERSHELL (read-only), replacing the anon key
   only with the public project anon key if needed:

```powershell
# Expected: HTTP 401 (or empty/denied), never rows from another account.
curl.exe -i "https://hambdrilihbarknynxic.supabase.co/rest/v1/ai_credentials?select=user_id&limit=1" `
  -H "apikey: <PUBLIC_ANON_KEY>"
```

If the result is 200 with rows, stop and re-check the migration/grants. Do not continue.
Recovery: the table is additive; no existing table was altered. Do not drop it while
credentials may exist.

---

## B. MAIN PC — POWERSHELL (Supabase CLI)

**Application:** PowerShell 7 or Windows PowerShell 5.1. **Admin:** not required for CLI login;
the CLI writes to your user profile. **Operation:** authenticates and modifies Supabase secrets/functions.

### B1. Verify prerequisites and repository

```powershell
Set-Location "F:\My_Projects\SEVT"
Test-Path "supabase\functions\ai-assistant\index.ts"   # Expected: True
Test-Path "supabase\migrations\0004_ai_credentials.sql" # Expected: True
npx supabase --version
```

If `npx` is unavailable, install Node.js LTS (already present on the Main PC). No npm package
is added to the project.

### B2. Authenticate and link the existing project

```powershell
npx supabase login
npx supabase link --project-ref hambdrilihbarknynxic
```

`login` opens a browser; complete it as the project owner. Expected: link succeeds and shows
the project reference. Recovery: run `npx supabase projects list` and confirm the ref; never
link a different project.

### B3. Check whether the encryption secret already exists

```powershell
npx supabase secrets list
```

This lists **names only**, never values.

- If `AI_ENCRYPTION_KEY` is present: **do not generate or replace it.** Existing ciphertext
  depends on it. Set/refresh only `SEVT_ORIGIN` if it is missing or wrong:
  ```powershell
  npx supabase secrets set SEVT_ORIGIN=https://alzaabixiv.github.io
  ```
- If it is absent: continue to B4. There are no stored credentials yet, so a new key is safe.

### B4. Generate exactly 32 random bytes (64 hex characters) with a CSPRNG

```powershell
$bytes = New-Object byte[] 32
$rng = [System.Security.Cryptography.RandomNumberGenerator]::Create()
try { $rng.GetBytes($bytes) } finally { $rng.Dispose() }
$key = -join ($bytes | ForEach-Object { $_.ToString('x2') })
if ($key -notmatch '^[0-9a-f]{64}$') { throw 'Encryption key generation failed length/format check.' }
```

Do not print `$key`. The Edge Function uses AES-256-GCM with a 32-byte key, a random
12-byte IV, and the 16-byte authentication tag appended by WebCrypto; ciphertext and IV are
stored base64. A 128-hex value is rejected by `aesKey()` and would make encryption fail.

### B5. Configure the secret without exposing it in command history

```powershell
$envFile = Join-Path $env:TEMP 'sevt-ai-secret.env'
@(
  "AI_ENCRYPTION_KEY=$key"
  "SEVT_ORIGIN=https://alzaabixiv.github.io"
) | Set-Content -Path $envFile -Encoding ascii
icacls $envFile /inheritance:r /grant:r "$($env:USERNAME):F" | Out-Null
npx supabase secrets set --env-file $envFile
Remove-Item $envFile -Force
Remove-Variable key
```

Expected: secret names are set. If your CLI version rejects `--env-file`, use:
```powershell
npx supabase secrets set AI_ENCRYPTION_KEY=$key SEVT_ORIGIN=https://alzaabixiv.github.io
```
PowerShell history stores `$key` as a variable reference, not its expanded value, but a child
process can briefly see the argument. Prefer `--env-file` where available. Never commit the
temporary file.

### B6. Deploy the function

```powershell
npx supabase functions deploy ai-assistant
npx supabase functions list
```

Expected: `ai-assistant` listed as deployed/active. If the CLI reports that `supabase/config.toml`
is missing, create it from the snippet below and re-run; do not put secrets in it.

```toml
project_id = "hambdrilihbarknynxic"

[functions.ai-assistant]
verify_jwt = true
```

`verify_jwt = true` keeps Supabase gateway authentication; the function independently verifies
the user with `auth.getUser`. Do not deploy with `--no-verify-jwt`.

Recovery: if deployment fails, leave the previous function version intact; do not delete the
table or rotate the key. Re-run `npx supabase functions list` and check the CLI output.

---

## C. Deployment verification (read-only)

**MAIN PC — POWERSHELL:**

```powershell
# Expected: 401 authentication required (gateway or function). It must not return status data.
curl.exe -i -X POST "https://hambdrilihbarknynxic.supabase.co/functions/v1/ai-assistant" `
  -H "Content-Type: application/json" -d '{"action":"status"}'

npx supabase secrets list   # names only; AI_ENCRYPTION_KEY and SEVT_ORIGIN present
```

**MAIN PC — BROWSER:** sign in to SEVT -> Settings -> AI Assistant:
1. Save provider/model/key once. Expect “Configured on your SEVT account.”
2. Refresh. The key input must remain empty; status remains configured.
3. Sign into the same account on a phone/isolated browser. AI must work without re-entering the key.
4. Test “Open YouTube”; the final response must not show HTTP 400.
5. Change theme/clock/avatar on one device; verify restoration on the other.
6. Power off the Main PC (owner control) and repeat a mobile AI request; hosted AI must still work.

Do not ask for the API key in chat. Do not remove the owner’s working credential merely to test.

---

## D. Encryption implementation facts

| Item | Actual implementation |
|---|---|
| Algorithm | AES-256-GCM via WebCrypto |
| Key | 32 bytes from `AI_ENCRYPTION_KEY`, exactly 64 hex characters |
| IV | 12 random bytes per encryption, stored base64 |
| Auth tag | 16 bytes, appended to ciphertext by WebCrypto |
| Ciphertext | base64 in `ai_credentials.ciphertext` |
| Missing key | `encrypt()` throws; save returns 503; no record written |
| Invalid key format | `aesKey()` returns null; same fail-closed behavior |
| Existing key | `secrets set` would overwrite; check `secrets list` first and preserve it |
| Key rotation | Would make existing ciphertext unreadable; re-entry required |

---

## E. Source-review findings

- `index.ts` is self-contained: imports only Deno std `serve` and `@supabase/supabase-js` from
  remote URLs. There are no local encryption/auth/provider modules. No `supabase/config.toml`
  exists in the repository at this commit.
- Identity comes from `auth.getUser(token)`; a client-supplied user id is never trusted.
- `ai_credentials` has RLS enabled with zero client policies; only service_role reads/writes.
- The raw key is never returned; status exposes only configured/provider/model.
- Provider base URLs are fixed (`openai`, `deepseek`, `anthropic`, `gemini`); custom provider
  keys cannot be stored by this backend and remain device-only in the frontend. This is a
  documented limitation, not a silent failure.
- Gemini uses the `x-goog-api-key` request header; its key is not placed in the URL.
- Provider calls set `redirect: "error"` and `credentials: "omit"`; provider error bodies are
  not relayed — only a generic provider-error status/message is returned.
- The Anthropic browser-only header (`anthropic-dangerous-direct-browser-access`) is removed
  from server-to-server requests.
- Changing provider with an empty key is rejected; empty replacement preserves the existing
  provider credential.
- Missing/invalid encryption key fails closed; provider errors are sanitized.
- Rate limiting is in-memory per function instance, not global; it is a reasonable limit, not
  a distributed quota.
- The frontend says “device-only” when the backend is unavailable; it does not claim sync.

**Remaining blockers:** no authenticated Supabase CLI/dashboard session in this environment;
production function/table return 404. The owner must complete Sections A–B, then C.

---

## F. Acceptance checklist

- [ ] Migration 0004 applied; RLS true; zero policies
- [ ] Anon direct table request denied
- [ ] `secrets list` shows both names (no values)
- [ ] Function deployed and listed
- [ ] Unauthenticated function request returns 401
- [ ] Key saved once; status configured after refresh
- [ ] Same account on second device uses AI without re-entry
- [ ] Provider/model restored
- [ ] Theme/clock/avatar restore across devices
- [ ] “Open YouTube” returns no HTTP 400
- [ ] Main PC powered off; hosted AI still works
- [ ] No secret appears in source, screenshots, logs or this guide
