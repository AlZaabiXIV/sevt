-- ============================================================
-- Stage 03.2 — Intelligent Target Device Management (ITDM)
--
-- Problem being fixed: public.user_settings is one row per account, so every
-- browser signed into the same SEVT account overwrote the same
-- voiceBridge.targetId. A phone paired to "Tesla" was silently re-pointed at
-- whichever browser saved last (observed: the Main PC), and only one target
-- could ever exist. Commands were therefore routed by shared account state
-- rather than by an explicit, per-device destination.
--
-- This migration introduces:
--   * sevt_devices        — one stable row per registered browser/device
--   * sevt_device_grants  — which controller (phone) may target which device
--   * sevt_device_codes   — short-lived authorization codes bound to one device
--   * command envelope columns on nav_requests
--   * itdm_* functions    — registration, codes, grants, listing, revocation,
--                           heartbeat and ATOMIC command claiming
--
-- All functions are SECURITY DEFINER with a pinned search_path, and execute is
-- revoked from PUBLIC so only authenticated clients may call them.
-- ============================================================

-- ---------- 1. Device registry ----------
create table if not exists public.sevt_devices (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  device_key text not null,
  name text not null,
  device_type text not null default 'other',
  platform text,
  revoked boolean not null default false,
  created_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  constraint sevt_devices_key_len check (char_length(device_key) between 8 and 128),
  constraint sevt_devices_name_len check (char_length(name) between 1 and 64),
  constraint sevt_devices_type_chk check (device_type in ('vehicle','desktop','laptop','mobile','tablet','other')),
  unique (user_id, device_key)
);

create index if not exists sevt_devices_user_idx on public.sevt_devices (user_id, last_seen_at desc);
alter table public.sevt_devices enable row level security;

drop policy if exists "sevt_devices_select_own" on public.sevt_devices;
create policy "sevt_devices_select_own" on public.sevt_devices
  for select using (auth.uid() = user_id);

-- ---------- 2. Controller grants ----------
create table if not exists public.sevt_device_grants (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  controller_key text not null,
  device_id uuid not null references public.sevt_devices(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (user_id, controller_key, device_id)
);

create index if not exists sevt_grants_controller_idx on public.sevt_device_grants (user_id, controller_key);
alter table public.sevt_device_grants enable row level security;

drop policy if exists "sevt_grants_select_own" on public.sevt_device_grants;
create policy "sevt_grants_select_own" on public.sevt_device_grants
  for select using (auth.uid() = user_id);

-- ---------- 3. Authorization codes ----------
create table if not exists public.sevt_device_codes (
  code text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  device_id uuid not null references public.sevt_devices(id) on delete cascade,
  expires_at timestamptz not null,
  used_at timestamptz
);
alter table public.sevt_device_codes enable row level security;
-- No client policies: only the SECURITY DEFINER functions touch this table.

-- ---------- 4. Command envelope on nav_requests ----------
alter table public.nav_requests add column if not exists target_device_id uuid;
alter table public.nav_requests add column if not exists controller_device_id uuid;
alter table public.nav_requests add column if not exists interaction_id text;
alter table public.nav_requests add column if not exists claimed_by uuid;
alter table public.nav_requests add column if not exists claimed_at timestamptz;
alter table public.nav_requests add column if not exists executed_at timestamptz;
alter table public.nav_requests add column if not exists expires_at timestamptz;
create index if not exists nav_requests_target_idx on public.nav_requests (user_id, target_device_id, created_at desc);

-- ---------- 5. Helpers ----------
create or replace function public.itdm_norm_type(p text)
returns text language sql immutable as $$
  select case lower(coalesce(p,''))
    when 'vehicle' then 'vehicle' when 'car' then 'vehicle'
    when 'desktop' then 'desktop' when 'laptop' then 'laptop'
    when 'mobile' then 'mobile' when 'phone' then 'mobile'
    when 'tablet' then 'tablet' else 'other' end;
$$;
revoke execute on function public.itdm_norm_type(text) from public;

-- Register (or refresh) the calling account's device.
create or replace function public.itdm_register_device(p_key text, p_name text, p_type text, p_platform text default null)
returns table (id uuid, name text, device_type text, revoked boolean)
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_uid uuid := auth.uid();
  v_row public.sevt_devices%rowtype;
begin
  if v_uid is null then raise exception 'authentication required' using errcode = '28000'; end if;
  if p_key is null or char_length(p_key) < 8 or char_length(p_key) > 128 then
    raise exception 'invalid device key' using errcode = '22023';
  end if;
  insert into public.sevt_devices (user_id, device_key, name, device_type, platform)
  values (v_uid, p_key, left(coalesce(nullif(trim(p_name),''),'SEVT Browser'),64), public.itdm_norm_type(p_type), left(coalesce(p_platform,''),120))
  on conflict (user_id, device_key) do update
    set name = excluded.name,
        device_type = excluded.device_type,
        platform = excluded.platform,
        last_seen_at = now()
  returning * into v_row;
  return query select v_row.id, v_row.name, v_row.device_type, v_row.revoked;
end $$;
revoke execute on function public.itdm_register_device(text,text,text,text) from public;
grant execute on function public.itdm_register_device(text,text,text,text) to authenticated;

-- Heartbeat: prove this device is alive right now.
create or replace function public.itdm_heartbeat(p_key text)
returns boolean language plpgsql security definer set search_path = public, pg_temp as $$
declare v_uid uuid := auth.uid(); v_n int;
begin
  if v_uid is null then raise exception 'authentication required' using errcode = '28000'; end if;
  update public.sevt_devices set last_seen_at = now()
   where user_id = v_uid and device_key = p_key and revoked = false;
  get diagnostics v_n = row_count;
  return v_n > 0;
end $$;
revoke execute on function public.itdm_heartbeat(text) from public;
grant execute on function public.itdm_heartbeat(text) to authenticated;

-- Rename without changing identity.
create or replace function public.itdm_rename_device(p_id uuid, p_name text)
returns boolean language plpgsql security definer set search_path = public, pg_temp as $$
declare v_uid uuid := auth.uid(); v_n int;
begin
  if v_uid is null then raise exception 'authentication required' using errcode = '28000'; end if;
  if p_name is null or char_length(trim(p_name)) < 1 then raise exception 'invalid name' using errcode = '22023'; end if;
  update public.sevt_devices set name = left(trim(p_name),64)
   where id = p_id and user_id = v_uid;
  get diagnostics v_n = row_count;
  return v_n > 0;
end $$;
revoke execute on function public.itdm_rename_device(uuid,text) from public;
grant execute on function public.itdm_rename_device(uuid,text) to authenticated;

-- Create a short-lived code bound to one specific device of this account.
create or replace function public.itdm_create_code(p_device_id uuid)
returns text language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_uid uuid := auth.uid();
  v_code text;
  v_ok boolean;
begin
  if v_uid is null then raise exception 'authentication required' using errcode = '28000'; end if;
  select exists(select 1 from public.sevt_devices d where d.id = p_device_id and d.user_id = v_uid and d.revoked = false) into v_ok;
  if not v_ok then raise exception 'device not found' using errcode = '22023'; end if;
  delete from public.sevt_device_codes where user_id = v_uid and (expires_at < now() or used_at is not null);
  loop
    v_code := lpad((floor(random() * 1000000))::int::text, 6, '0');
    begin
      insert into public.sevt_device_codes (code, user_id, device_id, expires_at)
      values (v_code, v_uid, p_device_id, now() + interval '10 minutes');
      exit;
    exception when unique_violation then
      -- regenerate
    end;
  end loop;
  return v_code;
end $$;
revoke execute on function public.itdm_create_code(uuid) from public;
grant execute on function public.itdm_create_code(uuid) to authenticated;

-- Redeem a code from a controller (the phone), creating an explicit grant.
create or replace function public.itdm_redeem_code(p_code text, p_controller_key text)
returns table (id uuid, name text, device_type text)
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_uid uuid := auth.uid();
  v_dev uuid;
  v_row public.sevt_devices%rowtype;
begin
  if v_uid is null then raise exception 'authentication required' using errcode = '28000'; end if;
  if p_code is null or char_length(trim(p_code)) <> 6 then raise exception 'invalid code' using errcode = '22023'; end if;
  if p_controller_key is null or char_length(p_controller_key) < 8 then raise exception 'invalid controller' using errcode = '22023'; end if;

  select c.device_id into v_dev
    from public.sevt_device_codes c
   where c.code = trim(p_code) and c.user_id = v_uid and c.used_at is null and c.expires_at > now()
   for update;
  if v_dev is null then raise exception 'code expired or invalid' using errcode = '22023'; end if;

  select * into v_row from public.sevt_devices d
   where d.id = v_dev and d.user_id = v_uid and d.revoked = false;
  if v_row.id is null then raise exception 'device revoked' using errcode = '42501'; end if;

  update public.sevt_device_codes set used_at = now() where code = trim(p_code);

  insert into public.sevt_device_grants (user_id, controller_key, device_id)
  values (v_uid, p_controller_key, v_dev)
  on conflict (user_id, controller_key, device_id) do nothing;

  return query select v_row.id, v_row.name, v_row.device_type;
end $$;
revoke execute on function public.itdm_redeem_code(text,text) from public;
grant execute on function public.itdm_redeem_code(text,text) to authenticated;

-- List devices for this account, marked with whether this controller may target them.
create or replace function public.itdm_list_devices(p_controller_key text)
returns table (id uuid, name text, device_type text, revoked boolean, is_self boolean, granted boolean, last_seen_at timestamptz)
language sql security definer set search_path = public, pg_temp as $$
  select d.id, d.name, d.device_type, d.revoked,
         (d.device_key = p_controller_key) as is_self,
         (d.device_key = p_controller_key or exists (
            select 1 from public.sevt_device_grants g
             where g.device_id = d.id and g.controller_key = p_controller_key and g.user_id = d.user_id
         )) as granted,
         d.last_seen_at
    from public.sevt_devices d
   where d.user_id = auth.uid() and d.revoked = false
   order by d.last_seen_at desc;
$$;
revoke execute on function public.itdm_list_devices(text) from public;
grant execute on function public.itdm_list_devices(text) to authenticated;

-- Revoke one device (and any grants that allowed targeting it).
create or replace function public.itdm_revoke_device(p_device_id uuid)
returns boolean language plpgsql security definer set search_path = public, pg_temp as $$
declare v_uid uuid := auth.uid(); v_n int;
begin
  if v_uid is null then raise exception 'authentication required' using errcode = '28000'; end if;
  update public.sevt_devices set revoked = true where id = p_device_id and user_id = v_uid;
  get diagnostics v_n = row_count;
  delete from public.sevt_device_grants where device_id = p_device_id and user_id = v_uid;
  delete from public.sevt_device_codes where device_id = p_device_id and user_id = v_uid;
  return v_n > 0;
end $$;
revoke execute on function public.itdm_revoke_device(uuid) from public;
grant execute on function public.itdm_revoke_device(uuid) to authenticated;

-- ATOMIC target-bound claim. Only the intended device may claim, exactly once.
create or replace function public.itdm_claim_command(p_id uuid, p_device_id uuid)
returns text language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_uid uuid := auth.uid();
  v_target uuid;
  v_claimed uuid;
  v_expires timestamptz;
  v_executed timestamptz;
begin
  if v_uid is null then raise exception 'authentication required' using errcode = '28000'; end if;

  -- The claiming device must exist, belong to this account and not be revoked.
  if not exists (select 1 from public.sevt_devices d
                  where d.id = p_device_id and d.user_id = v_uid and d.revoked = false) then
    return 'not-authorized';
  end if;

  select r.target_device_id, r.claimed_by, r.expires_at, r.executed_at
    into v_target, v_claimed, v_expires, v_executed
    from public.nav_requests r
   where r.id = p_id and r.user_id = v_uid
   for update;

  if v_target is null then return 'unaddressed'; end if;
  if v_target <> p_device_id then return 'wrong-target'; end if;
  if v_executed is not null then return 'already-executed'; end if;
  if v_expires is not null and v_expires < now() then return 'expired'; end if;
  if v_claimed is not null then
    if v_claimed = p_device_id then return 'already-claimed-by-me'; end if;
    return 'already-claimed';
  end if;

  update public.nav_requests
     set claimed_by = p_device_id, claimed_at = now()
   where id = p_id and user_id = v_uid and claimed_by is null;

  return 'claimed';
end $$;
revoke execute on function public.itdm_claim_command(uuid,uuid) from public;
grant execute on function public.itdm_claim_command(uuid,uuid) to authenticated;

-- Record that the intended device actually executed the command.
create or replace function public.itdm_mark_executed(p_id uuid, p_device_id uuid)
returns boolean language plpgsql security definer set search_path = public, pg_temp as $$
declare v_uid uuid := auth.uid(); v_n int;
begin
  if v_uid is null then raise exception 'authentication required' using errcode = '28000'; end if;
  update public.nav_requests set executed_at = now()
   where id = p_id and user_id = v_uid and target_device_id = p_device_id and claimed_by = p_device_id;
  get diagnostics v_n = row_count;
  return v_n > 0;
end $$;
revoke execute on function public.itdm_mark_executed(uuid,uuid) from public;
grant execute on function public.itdm_mark_executed(uuid,uuid) to authenticated;
