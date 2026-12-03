# Stage 02 — AI Credential Backend Deployment

Required project: `hambdrilihbarknynxic` (the existing SEVT Supabase project).
Do not create a second project. Do not rerun 0002/0003.

## MAIN PC — SUPABASE DASHBOARD (SQL Editor)

1. Open the SEVT project -> SQL Editor.
2. Paste and run `supabase/migrations/0004_ai_credentials.sql`.
3. Verify:
```sql
select tablename, rowsecurity from pg_tables where tablename='ai_credentials';
select policyname, cmd from pg_policies where tablename='ai_credentials';
```
Expected: `rowsecurity = true`, zero policies.

## MAIN PC — POWERSHELL (Supabase CLI, no global install required)

```powershell
cd F:\My_Projects\SEVT
npx supabase login
npx supabase link --project-ref hambdrilihbarknynxic
# Generate a 32-byte hex key once. Keep it private; do not paste it into chat/report.
$key = -join ((1..64) | ForEach-Object { '{0:x2}' -f (Get-Random -Maximum 256) })
npx supabase secrets set AI_ENCRYPTION_KEY=$key SEVT_ORIGIN=https://alzaabixiv.github.io
npx supabase functions deploy ai-assistant
```

Do not regenerate the key after credentials are saved; it would make existing ciphertext unreadable.
`SUPABASE_URL`, `SUPABASE_ANON_KEY` and `SUPABASE_SERVICE_ROLE_KEY` are supplied to the
function by Supabase; never place the service-role key in the frontend.

## MAIN PC — BROWSER verification

1. Sign into SEVT.
2. Settings -> AI Assistant. Status should initially be “Not configured” with secure storage available.
3. Save a provider/model/key once. Expect “Configured on your SEVT account.”
4. Refresh; status remains configured and the key input stays empty.
5. Sign into the same account in an isolated browser/phone; AI works without re-entering the key.
6. Test a command (Open YouTube) and confirm no HTTP 400.
7. Remove the key explicitly; status becomes Not configured.

## Rollback

- Stop using the function; delete the `ai-assistant` function in Supabase.
- The `ai_credentials` table can remain (encrypted); dropping it deletes stored keys but not accounts/media state.
- Do not rotate `AI_ENCRYPTION_KEY` unless all stored credentials will be re-entered.

## Cost

Uses the existing project's Edge Functions. No paid service is enabled by this code.
