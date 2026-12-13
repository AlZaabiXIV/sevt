begin;
create table public.sevt_github_developer_attempts (
  user_id uuid primary key references auth.users(id) on delete cascade,
  window_start timestamptz not null default now(),
  attempts integer not null default 0
);
alter table public.sevt_github_developer_attempts enable row level security;
revoke all on public.sevt_github_developer_attempts from public,anon,authenticated;
create function public.sevt_github_developer_attempt(p_user uuid) returns boolean
language plpgsql security definer set search_path='' as $$
declare count_attempts integer;
begin
  if not exists(select 1 from public.sevt_activity_access where owner_id=p_user) then return false; end if;
  insert into public.sevt_github_developer_attempts(user_id,attempts) values(p_user,1)
  on conflict(user_id) do update set
    attempts=case when sevt_github_developer_attempts.window_start <= now()-interval '5 minutes'
      then 1 else least(sevt_github_developer_attempts.attempts+1,9) end,
    window_start=case when sevt_github_developer_attempts.window_start <= now()-interval '5 minutes'
      then now() else sevt_github_developer_attempts.window_start end
  returning attempts into count_attempts;
  return count_attempts <= 8;
end;
$$;

create function public.sevt_github_developer_session(p_user uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare secret text;
declare expiry timestamptz;
begin
  if not exists(select 1 from public.sevt_activity_access where owner_id=p_user) then return null; end if;
  insert into public.sevt_developer_tokens(account_id,token_hash)
    values(p_user,sha256(convert_to(gen_random_uuid()::text||gen_random_uuid()::text,'UTF8'))) on conflict do nothing;
  delete from public.sevt_developer_sessions where account_id=p_user and expires_at<=now();
  delete from public.sevt_github_developer_attempts where user_id=p_user;
  secret := gen_random_uuid()::text || gen_random_uuid()::text;
  expiry := now()+interval '8 hours';
  insert into public.sevt_developer_sessions values (sha256(convert_to(secret,'UTF8')),p_user,expiry);
  return jsonb_build_object('session',secret,'expires_at',expiry);
end;
$$;

revoke execute on function public.sevt_github_developer_attempt(uuid),public.sevt_github_developer_session(uuid)
  from public,anon,authenticated;
grant execute on function public.sevt_github_developer_attempt(uuid),public.sevt_github_developer_session(uuid) to service_role;
commit;
