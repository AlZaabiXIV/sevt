-- ============================================================
-- Stage 03.3 — fix ambiguous column reference in itdm_register_device.
--
-- The function returns TABLE(id, name, device_type, revoked), which creates
-- PL/pgSQL output variables with those names. The UPDATE branch referenced the
-- bare column `id`, so for an existing device PostgreSQL raised
--   42702 column reference "id" is ambiguous
-- (first registration took the INSERT path and worked, which is why the defect
-- only appeared on re-registration / secret verification).
--
-- Fixed by qualifying every column through a table alias.
-- ============================================================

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

  select d.* into v_row from public.sevt_devices d
   where d.user_id = v_uid and d.device_key = p_key
   for update;

  if v_row.id is null then
    insert into public.sevt_devices as d (user_id, device_key, name, device_type, platform, secret_hash)
    values (v_uid, p_key, left(coalesce(nullif(trim(p_name),''),'SEVT Browser'),64),
            public.itdm_norm_type(p_type), left(coalesce(p_platform,''),120), v_hash)
    returning d.* into v_row;
  else
    if v_row.secret_hash is not null and v_row.secret_hash <> v_hash then
      raise exception 'device credential mismatch' using errcode = '42501';
    end if;
    update public.sevt_devices d
       set name = left(coalesce(nullif(trim(p_name),''),'SEVT Browser'),64),
           device_type = public.itdm_norm_type(p_type),
           platform = left(coalesce(p_platform,''),120),
           secret_hash = v_hash,
           last_seen_at = now()
     where d.id = v_row.id
     returning d.* into v_row;
  end if;

  return query select v_row.id, v_row.name, v_row.device_type, v_row.revoked;
end $$;
revoke execute on function public.itdm_register_device(text,text,text,text,text) from public;
grant execute on function public.itdm_register_device(text,text,text,text,text) to authenticated;

notify pgrst, 'reload schema';
