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

## Required deployment order (owner action)

Run these **on the Supabase project** (`hambdrilihbarknynxic`) from the Main PC:

1. Deploy the function:
   ```
   supabase functions deploy auth-identifier --no-verify-jwt
   ```
   (`--no-verify-jwt` is required because the caller has no session yet.)
2. Deploy the updated website so clients prefer the function.
3. Apply the migration:
   ```
   supabase db push
   ```
   or paste `0005_auth_identifier_hardening.sql` into the SQL editor.
4. Verify:
   - Sign in with a username still works.
   - `curl -X POST .../rest/v1/rpc/email_for_username` with only the anon key
     returns `permission denied for function`.

## Rollback

Re-grant to restore the old behaviour (insecure — avoid):

```sql
grant execute on function public.email_for_username(text) to anon, authenticated;
grant execute on function public.username_for_email(text) to anon, authenticated;
```

Rolling back the migration is only appropriate together with reverting the
client change, and it re-opens the enumeration vector.
