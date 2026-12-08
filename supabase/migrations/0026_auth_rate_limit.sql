-- Stage 03.7 — durable rate limiting for identifier sign-in.
-- The edge function previously kept attempts in module memory, which does not
-- survive isolate recycling, so the limit could be skipped. Attempts are now
-- counted atomically in the database.
create table if not exists public.auth_attempts (
  fingerprint text primary key,
  n integer not null default 0,
  window_start timestamptz not null default now()
);

alter table public.auth_attempts enable row level security;
revoke all on public.auth_attempts from anon;
revoke all on public.auth_attempts from authenticated;
grant all on public.auth_attempts to service_role;

create or replace function public.auth_rate_hit(p_fp text, p_window_ms integer, p_max integer)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_n integer;
  v_window interval := make_interval(secs => (p_window_ms::numeric / 1000.0));
begin
  insert into public.auth_attempts as a (fingerprint, n, window_start)
    values (p_fp, 1, now())
  on conflict (fingerprint) do update
    set n = case when a.window_start < now() - v_window then 1 else a.n + 1 end,
        window_start = case when a.window_start < now() - v_window then now() else a.window_start end
  returning a.n into v_n;

  delete from public.auth_attempts where window_start < now() - interval '1 day';
  return v_n > p_max;
end;
$$;

revoke execute on function public.auth_rate_hit(text, integer, integer) from public;
revoke execute on function public.auth_rate_hit(text, integer, integer) from anon;
revoke execute on function public.auth_rate_hit(text, integer, integer) from authenticated;
grant execute on function public.auth_rate_hit(text, integer, integer) to service_role;
