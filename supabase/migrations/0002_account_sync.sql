-- ============================================================================
-- SEVT — Account Synchronization migration 0002
-- Part 01 / Revision 01.8A / Gate B.4.1
-- Target: Supabase (PostgreSQL). Run in Supabase → SQL Editor → New query → Run.
--
-- SAFE TO RUN MORE THAN ONCE (idempotent). It:
--   * adds a server-managed `rev` column to public.user_settings (for optimistic
--     conflict detection between devices),
--   * grants the `authenticated` role the table privileges the client needs,
--   * keeps Row-Level Security ENABLED (never disabled),
--   * ensures user_settings + custom_sites are in the realtime publication.
-- It does NOT delete accounts, profiles, settings, layouts, custom sites or
-- navigation requests. It never uses or exposes a service-role key.
--
-- Tables touched: public.user_settings, public.custom_sites, public.profiles.
-- Column added  : public.user_settings.rev (integer NOT NULL DEFAULT 0).
-- ============================================================================

-- ---------------------------------------------------------------------------
-- STEP 0 — READ-ONLY pre-checks (inspect before applying; run separately if you
-- wish). These do not modify anything. Expected results in comments.
-- ---------------------------------------------------------------------------
-- select table_name, column_name, data_type from information_schema.columns
--   where table_schema='public'
--     and table_name in ('user_settings','profiles','custom_sites')
--   order by table_name, ordinal_position;
--   -- expect user_settings(user_id,data,rev?,updated_at), profiles(id,username,email,avatar,birthday,created_at),
--   --        custom_sites(id,user_id,name,url,created_at). If a table is missing, run supabase/schema.sql first.
--
-- select tablename, policyname, cmd, qual is not null as has_using, with_check is not null as has_check
--   from pg_policies where schemaname='public'
--     and tablename in ('user_settings','profiles','custom_sites');
--   -- expect select/insert/update (and delete for custom_sites) policies referencing auth.uid().
--
-- select grantee, privilege_type from information_schema.role_table_grants
--   where table_schema='public' and table_name='user_settings' and grantee='authenticated';
--   -- if empty, the client is blocked by missing grants (one root cause of silent sync failure).
--
-- select count(*) from public.user_settings;   -- how many users already have settings
-- select count(*) from public.user_settings where rev is null; -- should be 0 after step 1

-- ---------------------------------------------------------------------------
-- STEP 1 — Revision column for conflict-safe cross-device writes
-- ---------------------------------------------------------------------------
alter table public.user_settings add column if not exists rev integer not null default 0;

-- Backfill any NULL rev values defensively (no-op on new column)
update public.user_settings set rev = 0 where rev is null;

-- ---------------------------------------------------------------------------
-- STEP 2 — Privileges for the authenticated role
-- (RLS still restricts every row to its owner; these are table-level grants.)
-- ---------------------------------------------------------------------------
grant usage on schema public to authenticated;
grant select, insert, update, delete on public.user_settings to authenticated;
grant select, insert, update, delete on public.custom_sites to authenticated;
grant select, insert, update          on public.profiles     to authenticated;

-- ---------------------------------------------------------------------------
-- STEP 3 — Ensure RLS stays ON (never disabled as a workaround)
-- ---------------------------------------------------------------------------
alter table public.user_settings enable row level security;
alter table public.custom_sites enable row level security;
alter table public.profiles     enable row level security;

-- ---------------------------------------------------------------------------
-- STEP 4 — Real-time publication for cross-device live sync (idempotent)
-- ---------------------------------------------------------------------------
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

-- ---------------------------------------------------------------------------
-- STEP 5 — READ-ONLY post-checks (run separately to confirm).
-- ---------------------------------------------------------------------------
-- select column_name, data_type from information_schema.columns
--   where table_schema='public' and table_name='user_settings';
--   -- expect: user_id, data, rev, updated_at
-- select grantee, privilege_type from information_schema.role_table_grants
--   where table_schema='public' and table_name='user_settings' and grantee='authenticated'
--   order by privilege_type;
--   -- expect SELECT, INSERT, UPDATE, DELETE
-- select relrowsecurity from pg_class where relname='user_settings';
--   -- expect t (true)
-- select tablename from pg_publication_tables where pubname='supabase_realtime';
--   -- expect to include user_settings and custom_sites
-- select user_id, rev, updated_at from public.user_settings order by updated_at desc limit 5;
--   -- confirms data + rev present without exposing token columns

-- ---------------------------------------------------------------------------
-- RECOVERY INSTRUCTIONS
-- ---------------------------------------------------------------------------
-- This migration is additive and does not destroy data, so recovery is usually
-- unnecessary. If you must roll back the rev column:
--   alter table public.user_settings drop column if exists rev;
--   -- (The client detects the missing column and shows "no-rev (apply migration 0002)";
--   --  conflict-safe cross-device writes require rev, so keep it.)
-- To revoke the added privileges:
--   revoke select, insert, update, delete on public.user_settings from authenticated;
--   revoke select, insert, update, delete on public.custom_sites from authenticated;
--   revoke select, insert, update on public.profiles from authenticated;
-- Do NOT disable RLS to "fix" sync — that would expose every user's settings to every user.
