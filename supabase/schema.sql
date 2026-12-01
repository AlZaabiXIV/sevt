-- ============================================================
-- SEVT database schema
-- Run in Supabase -> SQL Editor -> New query -> Run
-- ============================================================

-- ---------- PROFILES (username, avatar, birthday) ----------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text unique,
  email text,
  avatar text,
  birthday date,
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

drop policy if exists "profiles_select_own" on public.profiles;
create policy "profiles_select_own" on public.profiles
  for select using (auth.uid() = id);

drop policy if exists "profiles_insert_own" on public.profiles;
create policy "profiles_insert_own" on public.profiles
  for insert with check (auth.uid() = id);

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own" on public.profiles
  for update using (auth.uid() = id) with check (auth.uid() = id);

-- ---------- CUSTOM SITES ----------
create table if not exists public.custom_sites (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  url text not null,
  created_at timestamptz not null default now()
);

alter table public.custom_sites enable row level security;

drop policy if exists "custom_sites_select_own" on public.custom_sites;
create policy "custom_sites_select_own" on public.custom_sites
  for select using (auth.uid() = user_id);

drop policy if exists "custom_sites_insert_own" on public.custom_sites;
create policy "custom_sites_insert_own" on public.custom_sites
  for insert with check (auth.uid() = user_id);

drop policy if exists "custom_sites_delete_own" on public.custom_sites;
create policy "custom_sites_delete_own" on public.custom_sites
  for delete using (auth.uid() = user_id);

drop policy if exists "custom_sites_update_own" on public.custom_sites;
create policy "custom_sites_update_own" on public.custom_sites
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- ---------- USER SETTINGS (theme, AI config, preferences) ----------
create table if not exists public.user_settings (
  user_id uuid primary key references auth.users(id) on delete cascade,
  data jsonb not null default '{}'::jsonb,
  rev integer not null default 0,
  updated_at timestamptz not null default now()
);

alter table public.user_settings add column if not exists rev integer not null default 0;
alter table public.user_settings enable row level security;

drop policy if exists "user_settings_select_own" on public.user_settings;
create policy "user_settings_select_own" on public.user_settings
  for select using (auth.uid() = user_id);

drop policy if exists "user_settings_insert_own" on public.user_settings;
create policy "user_settings_insert_own" on public.user_settings
  for insert with check (auth.uid() = user_id);

drop policy if exists "user_settings_update_own" on public.user_settings;
create policy "user_settings_update_own" on public.user_settings
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

grant usage on schema public to authenticated;
grant select, insert, update on public.profiles to authenticated;
grant select, insert, update, delete on public.custom_sites to authenticated;
grant select, insert, update, delete on public.user_settings to authenticated;

-- ---------- AUTO-CREATE PROFILE ON SIGN-UP ----------
create or replace function public.sevt_handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, username, email, avatar, birthday)
  values (
    new.id,
    coalesce(nullif(new.raw_user_meta_data->>'username', ''), split_part(new.email, '@', 1)),
    new.email,
    nullif(new.raw_user_meta_data->>'avatar', ''),
    nullif(new.raw_user_meta_data->>'birthday', '')::date
  )
  on conflict (id) do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.sevt_handle_new_user();

-- ---------- USERNAME -> EMAIL (for login by username) ----------
create or replace function public.email_for_username(uname text)
returns text language sql security definer set search_path = public as $$
  select email from public.profiles where lower(username) = lower(uname) limit 1;
$$;
grant execute on function public.email_for_username(text) to anon, authenticated;

-- ---------- EMAIL -> USERNAME (for "forgot username") ----------
create or replace function public.username_for_email(mail text)
returns text language sql security definer set search_path = public as $$
  select username from public.profiles where lower(email) = lower(mail) limit 1;
$$;
grant execute on function public.username_for_email(text) to anon, authenticated;

-- ---------- NAV REQUESTS (phone -> Tesla browser, realtime) ----------
create table if not exists public.nav_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null default 'place',
  label text,
  url text,
  lat double precision,
  lon double precision,
  origin_lat double precision,
  origin_lon double precision,
  created_at timestamptz not null default now()
);

alter table public.nav_requests enable row level security;

grant select, insert, delete on public.nav_requests to authenticated;

drop policy if exists "nav_requests_select_own" on public.nav_requests;
create policy "nav_requests_select_own" on public.nav_requests
  for select using (auth.uid() = user_id);

drop policy if exists "nav_requests_insert_own" on public.nav_requests;
create policy "nav_requests_insert_own" on public.nav_requests
  for insert with check (auth.uid() = user_id);

drop policy if exists "nav_requests_delete_own" on public.nav_requests;
create policy "nav_requests_delete_own" on public.nav_requests
  for delete using (auth.uid() = user_id);

-- Enable realtime for phone -> car push
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'nav_requests'
  ) then
    alter publication supabase_realtime add table public.nav_requests;
  end if;
end $$;

-- Enable realtime for cross-device settings + sites sync
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'user_settings'
  ) then
    alter publication supabase_realtime add table public.user_settings;
  end if;
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'custom_sites'
  ) then
    alter publication supabase_realtime add table public.custom_sites;
  end if;
end $$;
