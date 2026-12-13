-- Token-gated developer sessions. Dashboard privileges still require its account assignment.
begin;
create table public.sevt_developer_tokens (
  account_id uuid primary key references auth.users(id) on delete cascade,
  token_hash bytea not null check (octet_length(token_hash)=32),
  failures integer not null default 0,
  window_start timestamptz not null default now()
);
create table public.sevt_developer_sessions (
  session_hash bytea primary key,
  account_id uuid not null references public.sevt_developer_tokens(account_id) on delete cascade,
  expires_at timestamptz not null
);
alter table public.sevt_developer_tokens enable row level security;
alter table public.sevt_developer_sessions enable row level security;
revoke all on public.sevt_developer_tokens,public.sevt_developer_sessions from public,anon,authenticated;

create function public.sevt_developer_session_hash() returns bytea
language sql stable set search_path = '' as $$
  select sha256(convert_to(coalesce(
    nullif(current_setting('request.headers',true),'')::jsonb ->> 'x-sevt-developer-session', ''
  ), 'UTF8'));
$$;

create function public.sevt_developer_allowed() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.sevt_developer_sessions s
    join public.sevt_activity_access a on s.account_id in (a.owner_id,a.viewer_id)
    where s.account_id=auth.uid() and s.expires_at>statement_timestamp()
      and s.session_hash=public.sevt_developer_session_hash()
  );
$$;

create function public.sevt_developer_unlock(p_token text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  registration public.sevt_developer_tokens%rowtype;
  current_time_utc timestamptz := statement_timestamp();
  secret text;
  expiry timestamptz;
begin
  select * into registration from public.sevt_developer_tokens
    where account_id=auth.uid() for update;
  if not found or not exists (select 1 from public.sevt_activity_access where auth.uid() in (owner_id,viewer_id)) then
    return null;
  end if;
  if registration.window_start <= current_time_utc - interval '5 minutes' then
    registration.failures:=0;
    registration.window_start:=current_time_utc;
  end if;
  if registration.failures>=8 then return null; end if;
  if p_token is null or length(p_token)>256 or registration.token_hash<>sha256(convert_to(p_token,'UTF8')) then
    update public.sevt_developer_tokens set failures=registration.failures+1,window_start=registration.window_start
      where account_id=auth.uid();
    return null;
  end if;
  update public.sevt_developer_tokens set failures=0,window_start=current_time_utc where account_id=auth.uid();
  delete from public.sevt_developer_sessions where account_id=auth.uid() and expires_at<=current_time_utc;
  secret := gen_random_uuid()::text || gen_random_uuid()::text;
  expiry := current_time_utc + interval '7 days';
  insert into public.sevt_developer_sessions values (sha256(convert_to(secret,'UTF8')),auth.uid(),expiry);
  return jsonb_build_object('session',secret,'expires_at',expiry);
end;
$$;

create function public.sevt_developer_lock() returns void
language sql security definer set search_path = '' as $$
  delete from public.sevt_developer_sessions where account_id=auth.uid()
    and session_hash=public.sevt_developer_session_hash();
$$;

alter function public.sevt_activity_access_status() rename to sevt_activity_access_internal;
alter function public.sevt_activity_snapshot() rename to sevt_activity_snapshot_internal;
alter function public.sevt_activity_configure(text,boolean) rename to sevt_activity_configure_internal;
revoke execute on function public.sevt_activity_access_internal(),public.sevt_activity_snapshot_internal(),
 public.sevt_activity_configure_internal(text,boolean) from public,anon,authenticated;

create function public.sevt_activity_access_status() returns jsonb
language sql stable security definer set search_path = '' as $$
  select case when public.sevt_developer_allowed() then public.sevt_activity_access_internal() else null end;
$$;

create function public.sevt_activity_snapshot() returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  if not public.sevt_developer_allowed() then raise exception 'Developer mode required' using errcode='42501'; end if;
  return public.sevt_activity_snapshot_internal();
end;
$$;

create function public.sevt_activity_configure(p_username text,p_capture boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.sevt_developer_allowed() then raise exception 'Developer mode required' using errcode='42501'; end if;
  perform public.sevt_activity_configure_internal(p_username,p_capture);
end;
$$;

revoke execute on function public.sevt_developer_session_hash(),public.sevt_developer_allowed(),
 public.sevt_developer_unlock(text),public.sevt_developer_lock(),public.sevt_activity_access_status(),
 public.sevt_activity_snapshot(),public.sevt_activity_configure(text,boolean) from public,anon,authenticated;
grant execute on function public.sevt_developer_unlock(text),public.sevt_developer_lock(),
 public.sevt_activity_access_status(),public.sevt_activity_snapshot(),public.sevt_activity_configure(text,boolean) to authenticated;
notify pgrst,'reload schema';
commit;
