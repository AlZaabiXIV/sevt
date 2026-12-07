-- Stage 03.4-R3 — secure self-recovery of a revoked device.
-- Proof required: authenticated account + exact device key + device secret.
-- A different browser cannot restore another registration, and removing the
-- registration then re-registering creates a new identity requiring a code.
create or replace function public.itdm_restore_device(p_device_id uuid, p_key text, p_secret text)
returns boolean language plpgsql security definer set search_path = public, pg_temp as $$
declare v_uid uuid := auth.uid(); v_n int;
begin
  if v_uid is null then raise exception 'authentication required' using errcode = '28000'; end if;
  if p_key is null or char_length(p_key) < 8 or p_secret is null or char_length(p_secret) < 24 then
    raise exception 'device credentials required' using errcode = '28000';
  end if;
  update public.sevt_devices d
     set revoked = false,
         ready_at = null,
         last_seen_at = now()
   where d.id = p_device_id
     and d.user_id = v_uid
     and d.device_key = p_key
     and d.secret_hash = public.itdm_hash_secret(p_secret)
     and d.revoked = true;
  get diagnostics v_n = row_count;
  return v_n > 0;
end $$;
revoke execute on function public.itdm_restore_device(uuid, text, text) from public;
grant execute on function public.itdm_restore_device(uuid, text, text) to authenticated;

notify pgrst, 'reload schema';
