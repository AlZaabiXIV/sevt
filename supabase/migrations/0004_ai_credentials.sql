-- 0004_ai_credentials.sql — encrypted per-account AI provider credentials
-- Run after 0003_media_state.sql. Idempotent and non-destructive.
--
-- The table is intentionally inaccessible to anon/authenticated clients. Only the
-- service-role Edge Function may read/write ciphertext. The frontend never receives
-- the raw key and never stores it in user_settings.

create table if not exists public.ai_credentials (
  user_id     uuid primary key references auth.users(id) on delete cascade,
  provider    text not null,
  model       text not null default '',
  base_url    text not null default '',
  ciphertext  text not null,
  iv          text not null,
  updated_at  timestamptz not null default now()
);

alter table public.ai_credentials enable row level security;

-- No policies for anon/authenticated: direct client access is denied even if a
-- caller knows the table name. The Edge Function uses the service role.
revoke all on public.ai_credentials from anon;
revoke all on public.ai_credentials from authenticated;
grant all on public.ai_credentials to service_role;

-- Verification:
--   select tablename, rowsecurity from pg_tables where tablename='ai_credentials';
--   select policyname, cmd from pg_policies where tablename='ai_credentials';
-- Expected: rowsecurity=true, zero policies.
-- Recovery: dropping the table removes stored credentials only; it does not affect
-- accounts or media state. Do not drop without a backup.
