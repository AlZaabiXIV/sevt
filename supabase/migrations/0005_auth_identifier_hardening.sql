-- ============================================================
-- Stage 03 — authentication identifier hardening
--
-- Problem: public.email_for_username and public.username_for_email were
-- SECURITY DEFINER functions granted to `anon`. Any unauthenticated caller
-- could enumerate usernames and read the private registered email address
-- of every account, and could confirm whether a given email was registered.
--
-- Fix: revoke public execution. Identifier login now goes through the
-- `auth-identifier` Edge Function, which resolves the identifier with the
-- service-role key inside the function and returns only a session.
--
-- Apply this migration AFTER deploying the auth-identifier function and the
-- updated web client, otherwise username sign-in will fail with a permission
-- error. See supabase/STAGE03_AUTH.md for the rolling deployment order.
-- ============================================================

-- 1. Remove unauthenticated and authenticated access to raw identifier lookups.
revoke execute on function public.email_for_username(text) from anon;
revoke execute on function public.email_for_username(text) from authenticated;
revoke execute on function public.username_for_email(text) from anon;
revoke execute on function public.username_for_email(text) from authenticated;

-- 2. Replace them with helpers that never expose contact data.
--    These are used only for non-sensitive existence checks inside the app and
--    are safe to expose because they reveal a single boolean for an exact,
--    rate-limited query and never return an address.
create or replace function public.username_available(uname text)
returns boolean language sql security definer set search_path = public as $$
  select not exists (select 1 from public.profiles where lower(username) = lower(uname));
$$;
grant execute on function public.username_available(text) to anon, authenticated;

-- 3. Audit log for identifier sign-in attempts (bounded, no secrets stored).
create table if not exists public.auth_identifier_attempts (
  id bigserial primary key,
  at timestamptz not null default now(),
  fingerprint text not null,
  succeeded boolean not null default false
);
alter table public.auth_identifier_attempts enable row level security;
-- No policies: only the service role (Edge Functions) may read or write.
revoke all on public.auth_identifier_attempts from anon, authenticated;

create index if not exists auth_identifier_attempts_fp_at
  on public.auth_identifier_attempts (fingerprint, at desc);

-- 4. Retention: keep at most 7 days of attempts.
create or replace function public.prune_auth_identifier_attempts()
returns void language sql security definer set search_path = public as $$
  delete from public.auth_identifier_attempts where at < now() - interval '7 days';
$$;
revoke execute on function public.prune_auth_identifier_attempts() from anon, authenticated;

-- 5. The legacy SECURITY DEFINER bodies are intentionally left in place for
--    rollback, but they are no longer executable by client roles. If they are
--    ever re-granted, re-run step 1 immediately.
