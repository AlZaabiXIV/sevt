-- SEVT — custom sites per user
-- Run this in the Supabase SQL Editor (or apply via CLI).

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

-- Auto-set user_id on insert from the authenticated user.
create or replace function public.sevt_set_user_id()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  new.user_id := auth.uid();
  return new;
end $$;

drop trigger if exists custom_sites_set_user_id on public.custom_sites;
create trigger custom_sites_set_user_id
before insert on public.custom_sites
for each row execute function public.sevt_set_user_id();
