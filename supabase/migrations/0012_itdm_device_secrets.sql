-- ============================================================
-- Stage 03.3 — device-bound authorization for ITDM
--
-- Finding: itdm_claim_command(p_id, p_device_id) only verified that the device
-- belonged to the caller's account and was not revoked. Any other signed-in
-- device of the same account could therefore pass a different device's UUID and
-- claim/acknowledge its command — same-account impersonation.
--
-- Fix: each target device holds a secret (generated on the device, never sent to
-- the browser of another device). Only its SHA-256 hash is stored. Claim,
-- mark-executed, heartbeat and registration continuity all require the secret.
-- The secret is never returned by any function.
--
-- Also adds an explicit readiness check so an interactive command is not
-- submitted to a target that is not currently connected.
-- ============================================================

create extension if not exists pgcrypto with schema extensions;

alter table public.sevt_devices add column if not exists secret_hash text;

create or replace function public.itdm_hash_secret(p_secret text)
returns text language sql immutable as $$
  select encode(extensions.digest(coalesce(p_secret,''), 'sha256'), 'hex');
$$;
revoke execute on function public.itdm_hash_secret(text) from public;

-- Registration now binds a secret. A device key can only be (re)registered by
-- the holder of its secret; an unbound legacy row adopts the first secret.
drop function if exists public.itdm_register_device(text, text, text, text);
create or replace function public.itdm_register_device(
  p_key text, p_name text, p_type text, p_platform text, p_secret text
)
returns table (id uuid, name text, device_type text, revoked boolean)
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_uid uuid := auth.uid();
  v_row public.sevt_devices%rowtype;
  v_hash text;
begin
  if v_uid is null then raise exception 'authentication required' using errcode = '28000'; end if;
  if p_key is null or char_length(p_key) < 8 or char_length(p_key) > 128 then
    raise exception 'invalid device key' using errcode = '22023';
  end if;
  if p_secret is null or char_length(p_secret) < 24 then
    raise exception 'device secret required' using errcode = '28000';
  end if;
  v_hash := public.itdm_hash_secret(p_secret);

  select * into v_row from public.sevt_devices
   where user_id = v_uid and device_key = p_key for update;

  if v_row.id is null then
    insert into public.sevt_devices (user_id, device_key, name, device_type, platform, secret_hash)
    values (v_uid, p_key, left(coalesce(nullif(trim(p_name),''),'SEVT Browser'),64),
            public.itdm_norm_type(p_type), left(coalesce(p_platform,''),120), v_hash)
    returning * into v_row;
  else
    if v_row.secret_hash is not null and v_row.secret_hash <> v_hash then
      raise exception 'device credential mismatch' using errcode = '42501';
    end if;
    update public.sevt_devices
       set name = left(coalesce(nullif(trim(p_name),''),'SEVT Browser'),64),
           device_type = public.itdm_norm_type(p_type),
           platform = left(coalesce(p_platform,''),120),
           secret_hash = v_hash,
           last_seen_at = now()
     where id = v_row.id
     returning * into v_row;
  end if;

  return query select v_row.id, v_row.name, v_row.device_type, v_row.revoked;
end $$;
revoke execute on function public.itdm_register_device(text,text,text,text,text) from public;
grant execute on function public.itdm_register_device(text,text,text,text,text) to authenticated;

-- Heartbeat requires the secret.
drop function if exists public.itdm_heartbeat(text);
create or replace function public.itdm_heartbeat(p_key text, p_secret text)
returns boolean language plpgsql security definer set search_path = public, pg_temp as $$
declare v_uid uuid := auth.uid(); v_n int;
begin
  if v_uid is null then raise exception 'authentication required' using errcode = '28000'; end if;
  update public.sevt_devices set last_seen_at = now()
   where user_id = v_uid and device_key = p_key and revoked = false
     and secret_hash = public.itdm_hash_secret(p_secret);
  get diagnostics v_n = row_count;
  return v_n > 0;
end $$;
revoke execute on function public.itdm_heartbeat(text,text) from public;
grant execute on function public.itdm_heartbeat(text,text) to authenticated;

-- Claim now requires proof of device identity.
drop function if exists public.itdm_claim_command(uuid, uuid);
create or replace function public.itdm_claim_command(p_id uuid, p_device_id uuid, p_secret text)
returns text language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_uid uuid := auth.uid();
  v_target uuid;
  v_claimed uuid;
  v_expires timestamptz;
  v_executed timestamptz;
begin
  if v_uid is null then raise exception 'authentication required' using errcode = '28000'; end if;

  -- The claiming device must exist, belong to this account, not be revoked and
  -- prove possession of its secret. A UUID alone is never sufficient.
  if not exists (select 1 from public.sevt_devices d
                  where d.id = p_device_id and d.user_id = v_uid and d.revoked = false
                    and d.secret_hash = public.itdm_hash_secret(p_secret)) then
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
revoke execute on function public.itdm_claim_command(uuid,uuid,text) from public;
grant execute on function public.itdm_claim_command(uuid,uuid,text) to authenticated;

-- Execution marking requires proof of device identity.
drop function if exists public.itdm_mark_executed(uuid, uuid);
create or replace function public.itdm_mark_executed(p_id uuid, p_device_id uuid, p_secret text)
returns boolean language plpgsql security definer set search_path = public, pg_temp as $$
declare v_uid uuid := auth.uid(); v_n int;
begin
  if v_uid is null then raise exception 'authentication required' using errcode = '28000'; end if;
  if not exists (select 1 from public.sevt_devices d
                  where d.id = p_device_id and d.user_id = v_uid and d.revoked = false
                    and d.secret_hash = public.itdm_hash_secret(p_secret)) then
    return false;
  end if;
  update public.nav_requests set executed_at = now()
   where id = p_id and user_id = v_uid and target_device_id = p_device_id and claimed_by = p_device_id;
  get diagnostics v_n = row_count;
  return v_n > 0;
end $$;
revoke execute on function public.itdm_mark_executed(uuid,uuid,text) from public;
grant execute on function public.itdm_mark_executed(uuid,uuid,text) to authenticated;

-- Readiness: a command must not be submitted to a target that is not connected.
create or replace function public.itdm_target_ready(p_device_id uuid, p_max_age_seconds int default 75)
returns boolean language sql security definer set search_path = public, pg_temp as $$
  select exists (
    select 1 from public.sevt_devices d
     where d.id = p_device_id and d.user_id = auth.uid() and d.revoked = false
       and d.last_seen_at > now() - make_interval(secs => greatest(15, least(600, coalesce(p_max_age_seconds, 75))))
  );
$$;
revoke execute on function public.itdm_target_ready(uuid,int) from public;
grant execute on function public.itdm_target_ready(uuid,int) to authenticated;

-- Controller-side cancellation for a command that was never executed.
create or replace function public.itdm_cancel_command(p_id uuid)
returns boolean language plpgsql security definer set search_path = public, pg_temp as $$
declare v_uid uuid := auth.uid(); v_n int;
begin
  if v_uid is null then raise exception 'authentication required' using errcode = '28000'; end if;
  delete from public.nav_requests
   where id = p_id and user_id = v_uid and executed_at is null and claimed_by is null;
  get diagnostics v_n = row_count;
  return v_n > 0;
end $$;
revoke execute on function public.itdm_cancel_command(uuid) from public;
grant execute on function public.itdm_cancel_command(uuid) to authenticated;
