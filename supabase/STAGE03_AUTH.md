# Stage 03 — Secure identifier authentication

## What was wrong

`public.email_for_username(uname text)` and `public.username_for_email(mail text)`
were `SECURITY DEFINER` functions granted to the `anon` role. Any unauthenticated
caller could:

- Enumerate registered usernames (a non-null result confirms existence).
- Read the private registered email address for any username.
- Confirm whether a given email address has an account.

Client-side "generic error" messages did not mitigate this: the data was
retrievable directly from the REST endpoint.

## What changed

1. **New Edge Function** `supabase/functions/auth-identifier/index.ts`
   - Accepts `{ identifier, password }`.
   - Resolves a username to an email **inside the function** with the
     service-role key. The email is never returned.
   - Calls Supabase Auth's password grant.
   - Returns only `{ access_token, refresh_token, user: { id, email } }`.
   - Uniform 401 for unknown identifier, wrong password, or malformed input.
   - Per-client rate limiting (10 attempts / 5 minutes) plus a database audit
     table.

2. **Migration** `supabase/migrations/0005_auth_identifier_hardening.sql`
   - Revokes `execute` on both legacy RPCs from `anon` and `authenticated`.
   - Adds `username_available(text)` (boolean only, no contact data).
   - Adds `auth_identifier_attempts` (service-role only, 7-day retention).

3. **Clients**
   - Web: `sevtSecureSignin()` calls the function first and falls back to the
     legacy RPC when the function is not deployed (so nobody is locked out).
   - Android: `SupabaseClient.signInWithIdentifier()` does the same.

## Deployment status (Stage 03.1)

**Deployed and verified on project `hambdrilihbarknynxic`.**

1. `auth-identifier` deployed with `--no-verify-jwt` on 2026-12-07.
2. Migrations applied in order: `0005`, `0006`, `0007`, `0008`, `0009`.
3. Live verification (`tests/auth-deployed-backend-test.mjs`, 8/8):
   - Endpoint reachable; unknown email and username both return an identical
     generic 401; malformed requests return a generic 400.
   - CORS preflight allows `https://alzaabixiv.github.io` only.
   - Rate limiting engages at 10 attempts / 5 minutes.
   - `email_for_username`, `username_for_email` and `username_available` return
     `42501 permission denied` for the anon role.

### Two findings corrected during deployment

- **`revoke ... from anon` was insufficient.** PostgreSQL grants `EXECUTE` to
  `PUBLIC` by default, so the anon role inherited it. Migration `0006` revokes
  the `PUBLIC` grant. Without this the legacy functions remained callable
  (verified live: HTTP 200).
- **New `sb_secret_` API keys.** This project issues the new key format, and the
  backend role had no `SELECT` on `public.profiles`, so username resolution
  failed with `42501 permission denied for table profiles` while email login
  worked. Migration `0008` grants `SELECT` on `profiles` to `service_role` only.

### Still required from the owner

*None for authentication.* The controlled verification account created for
end-to-end testing was removed by migration `0009`.

## Rollback

Re-grant to restore the old behaviour (insecure — avoid):

```sql
grant execute on function public.email_for_username(text) to anon, authenticated;
grant execute on function public.username_for_email(text) to anon, authenticated;
```

Rolling back the migration is only appropriate together with reverting the
client change, and it re-opens the enumeration vector.
