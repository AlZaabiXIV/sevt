# AI Assistant backend (Gate A.0.3-R1)

This Edge Function stores per-account AI provider credentials encrypted with AES-256-GCM
and proxies provider calls so the raw key never reaches the browser.

## Deployment (owner, Supabase Dashboard/CLI from the Main PC)

1. Apply `supabase/migrations/0004_ai_credentials.sql` in the SQL Editor.
   It creates `ai_credentials`, enables RLS, removes anon/authenticated access and
   grants the service role only. Do not rerun 0002/0003.
2. Set the function secret (64 hex characters = 32 bytes; generate once and keep it private):
   `supabase secrets set AI_ENCRYPTION_KEY=<64 hex> SEVT_ORIGIN=https://alzaabixiv.github.io`
3. Deploy:
   `supabase functions deploy ai-assistant`
   The Supabase project URL, anon key and service-role key are provided to the function
   automatically. Never put the service-role key in the frontend or a report.
4. Verify from the Main PC with a signed-in browser: Settings -> AI Assistant should show
   "Configured on your SEVT account" after saving a key, and the same status on a second
   device after signing into the same account.

## Security model

- The user identity comes from the verified Supabase JWT, never from a supplied user id.
- `ai_credentials` has RLS enabled and zero client policies; only service_role reads it.
- Keys are encrypted at rest with a separate secret; clients receive only `configured`,
  provider and model.
- Provider base URLs are fixed allowlists; the function is not an open proxy.
- Requests are bounded (250 KB, 60 s timeout, 30/min per account).
- Deleting the row removes the credential. Replacing with an empty key preserves the
  existing ciphertext by design.

## Cost

Uses the existing Supabase project's Edge Functions. No paid service is enabled by this
code. Confirm the project's current plan limits before heavy use.

## Current status

Source and migration are in the repository. **Production deployment is pending owner
action**; until deployed, SEVT reports "Secure account storage is not deployed" and keeps
a key on the current device only.
