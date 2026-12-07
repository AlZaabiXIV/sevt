-- ============================================================
-- Stage 03.4-R2 — Device management corrections (migration 0018)
--
-- 1. itdm_list_devices_v2 returns revoked registrations as well, so the UI can
--    distinguish "revoked authorization" from "removed registration".
-- 2. itdm_revoke_device also cancels pending commands addressed to the device
--    and clears its readiness, so a revoked target cannot execute a queued
--    command after reconnecting.
-- 3. itdm_remove_device permanently deletes an obsolete registration. The
--    calling browser may not remove itself, and the caller must prove the
--    controller key it already uses for listing.
-- ============================================================

create or replace function public.itdm_list_devices_v2(p_controller_key text)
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
   where d.user_id = auth.uid()
   order by d.revoked asc, d.last_seen_at desc;
$$;
revoke execute on function public.itdm_list_devices_v2(text) from public;
grant execute on function public.itdm_list_devices_v2(text) to authenticated;

create or replace function public.itdm_revoke_device(p_device_id uuid)
returns boolean language plpgsql security definer set search_path = public, pg_temp as $$
declare v_uid uuid := auth.uid(); v_n int;
begin
  if v_uid is null then raise exception 'authentication required' using errcode = '28000'; end if;
  update public.sevt_devices
     set revoked = true,
         ready_at = null
   where id = p_device_id and user_id = v_uid;
  get diagnostics v_n = row_count;
  delete from public.sevt_device_grants where device_id = p_device_id and user_id = v_uid;
  delete from public.sevt_device_codes where device_id = p_device_id and user_id = v_uid;
  -- A revoked target must not keep an undelivered command that could run later.
  update public.nav_requests
     set status = 'cancelled'
   where user_id = v_uid
     and target_device_id = p_device_id
     and executed_at is null
     and status not in ('cancelled', 'failed');
  return v_n > 0;
end $$;
revoke execute on function public.itdm_revoke_device(uuid) from public;
grant execute on function public.itdm_revoke_device(uuid) to authenticated;

create or replace function public.itdm_remove_device(p_device_id uuid, p_controller_key text)
returns boolean language plpgsql security definer set search_path = public, pg_temp as $$
declare v_uid uuid := auth.uid(); v_n int; v_self boolean;
begin
  if v_uid is null then raise exception 'authentication required' using errcode = '28000'; end if;
  if p_controller_key is null or char_length(p_controller_key) < 8 then
    raise exception 'invalid controller' using errcode = '22023';
  end if;
  select (d.device_key = p_controller_key) into v_self
    from public.sevt_devices d
   where d.id = p_device_id and d.user_id = v_uid;
  if v_self is null then raise exception 'device not found' using errcode = '22023'; end if;
  if v_self then raise exception 'cannot remove this device' using errcode = '22023'; end if;
  update public.nav_requests
     set status = 'cancelled'
   where user_id = v_uid
     and target_device_id = p_device_id
     and executed_at is null
     and status not in ('cancelled', 'failed');
  delete from public.sevt_devices where id = p_device_id and user_id = v_uid;
  get diagnostics v_n = row_count;
  return v_n > 0;
end $$;
revoke execute on function public.itdm_remove_device(uuid, text) from public;
grant execute on function public.itdm_remove_device(uuid, text) to authenticated;
