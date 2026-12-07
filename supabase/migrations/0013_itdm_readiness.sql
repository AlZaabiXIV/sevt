-- ============================================================
-- Stage 03.3 — distinguish "registered" from "ready to execute".
--
-- Registration proves the device is alive once; it must not make the device
-- look ready forever. Readiness is now driven only by an explicit heartbeat,
-- so a stale or suspended browser cannot be treated as an execution target.
-- ============================================================

alter table public.sevt_devices add column if not exists ready_at timestamptz;

-- Existing rows: treat their last heartbeat-equivalent time as readiness.
update public.sevt_devices set ready_at = last_seen_at where ready_at is null;

drop function if exists public.itdm_heartbeat(text, text);
create or replace function public.itdm_heartbeat(p_key text, p_secret text)
returns boolean language plpgsql security definer set search_path = public, pg_temp as $$
declare v_uid uuid := auth.uid(); v_n int;
begin
  if v_uid is null then raise exception 'authentication required' using errcode = '28000'; end if;
  update public.sevt_devices set last_seen_at = now(), ready_at = now()
   where user_id = v_uid and device_key = p_key and revoked = false
     and secret_hash = public.itdm_hash_secret(p_secret);
  get diagnostics v_n = row_count;
  return v_n > 0;
end $$;
revoke execute on function public.itdm_heartbeat(text,text) from public;
grant execute on function public.itdm_heartbeat(text,text) to authenticated;

create or replace function public.itdm_target_ready(p_device_id uuid, p_max_age_seconds int default 75)
returns boolean language sql security definer set search_path = public, pg_temp as $$
  select exists (
    select 1 from public.sevt_devices d
     where d.id = p_device_id and d.user_id = auth.uid() and d.revoked = false
       and d.ready_at is not null
       and d.ready_at > now() - make_interval(secs => greatest(15, least(600, coalesce(p_max_age_seconds, 75))))
  );
$$;
revoke execute on function public.itdm_target_ready(uuid,int) from public;
grant execute on function public.itdm_target_ready(uuid,int) to authenticated;
