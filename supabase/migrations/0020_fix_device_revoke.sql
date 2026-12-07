-- Stage 03.4-R2 — correct the revoke/remove cancellation statement.
-- nav_requests has no "status" column; undelivered commands are removed the
-- same way itdm_cancel_command removes them.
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
  delete from public.nav_requests
   where user_id = v_uid
     and target_device_id = p_device_id
     and executed_at is null
     and claimed_by is null;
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
  delete from public.nav_requests
   where user_id = v_uid
     and target_device_id = p_device_id
     and executed_at is null
     and claimed_by is null;
  delete from public.sevt_devices where id = p_device_id and user_id = v_uid;
  get diagnostics v_n = row_count;
  return v_n > 0;
end $$;
revoke execute on function public.itdm_remove_device(uuid, text) from public;
grant execute on function public.itdm_remove_device(uuid, text) to authenticated;

notify pgrst, 'reload schema';
