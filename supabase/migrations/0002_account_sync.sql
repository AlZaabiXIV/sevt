-- ============================================================
-- Gate B.4 — SEVT Account Synchronization (SASS)
-- Idempotent, non-destructive migration. Run in Supabase → SQL Editor.
--
-- Why: the client now performs field-level, revision-checked updates to
-- public.user_settings (rev) and requires explicit table grants to the
-- authenticated role. Without the `rev` column or the grants, cross-device
-- settings either fail silently or clobber each other.
-- ============================================================

-- 1) Revision column for optimistic concurrency (server-managed)
alter table public.user_settings add column if not exists rev integer not null default 0;

-- 2) Explicit grants to the authenticated role (RLS still restricts rows)
grant usage on schema public to authenticated;
grant select, insert, update, delete on public.user_settings to authenticated;
grant select, insert, update, delete on public.custom_sites to authenticated;
grant select, insert, update on public.profiles to authenticated;

-- 3) RLS must be enabled (never disabled as a workaround)
alter table public.user_settings enable row level security;
alter table public.custom_sites enable row level security;
alter table public.profiles enable row level security;

-- 4) Realtime publication for cross-device live sync (idempotent)
do $$
begin
  if not exists (select 1 from pg_publication_tables
                 where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'user_settings') then
    alter publication supabase_realtime add table public.user_settings;
  end if;
  if not exists (select 1 from pg_publication_tables
                 where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'custom_sites') then
    alter publication supabase_realtime add table public.custom_sites;
  end if;
end $$;

-- Verification (run separately to confirm):
--   select column_name from information_schema.columns
--     where table_schema='public' and table_name='user_settings';   -- expect data, rev, updated_at
--   select grantee, privilege_type from information_schema.role_table_grants
--     where table_schema='public' and table_name='user_settings'
--       and grantee='authenticated';                                 -- expect SELECT/INSERT/UPDATE/DELETE
--   select tablename from pg_publication_tables where pubname='supabase_realtime';
