-- 0003_media_state.sql — SEVT/PLEXLA independent media state (Revision 01.9 Gate A)
-- Idempotent, non-destructive. Run after 0002_account_sync.sql.
--
-- Purpose: account-scoped playback progress, watched state, queued next episodes and
-- recently-played ordering, separate from the shared Plex media library and from the
-- owner's Plex watch history. RLS restricts every row to auth.uid().

create extension if not exists pgcrypto;

create table if not exists public.media_state (
  user_id        uuid        not null references auth.users(id) on delete cascade,
  server_id      text        not null default 'designated',
  rating_key     text        not null,
  media_type     text        not null default 'movie',
  position_ms    bigint      not null default 0 check (position_ms >= 0),
  duration_ms    bigint      not null default 0 check (duration_ms >= 0),
  watched        boolean     not null default false,
  queued         boolean     not null default false,
  last_played_at timestamptz,
  updated_at     timestamptz not null default now(),
  rev            integer     not null default 1,
  primary key (user_id, server_id, rating_key)
);

create index if not exists media_state_user_recent_idx
  on public.media_state (user_id, last_played_at desc nulls last);
create index if not exists media_state_user_watched_idx
  on public.media_state (user_id, watched);

alter table public.media_state enable row level security;

drop policy if exists "media_state_select_own" on public.media_state;
create policy "media_state_select_own" on public.media_state
  for select using (auth.uid() = user_id);

drop policy if exists "media_state_insert_own" on public.media_state;
create policy "media_state_insert_own" on public.media_state
  for insert with check (auth.uid() = user_id);

drop policy if exists "media_state_update_own" on public.media_state;
create policy "media_state_update_own" on public.media_state
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "media_state_delete_own" on public.media_state;
create policy "media_state_delete_own" on public.media_state
  for delete using (auth.uid() = user_id);

grant select, insert, update, delete on public.media_state to authenticated;

-- Also expose the existing settings row to realtime (already granted in 0002;
-- repeated idempotently for safety).
do $$ begin
  begin
    alter publication supabase_realtime add table public.media_state;
  exception when duplicate_object then null; end;
end $$;

-- Pre-migration diagnostics:
--   select count(*) from public.media_state;  -- should fail before migration
-- Post-migration verification:
--   select tablename, rowsecurity from pg_tables where tablename = 'media_state';
--   select policyname, cmd from pg_policies where tablename = 'media_state';
--   select indexname from pg_indexes where tablename = 'media_state';
-- Recovery: dropping the table is destructive; take a backup first:
--   create table public.media_state_backup as select * from public.media_state;
