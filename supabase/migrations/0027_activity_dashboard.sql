-- Owner-only assignment and first-party activity. Install on the local test
-- database first. This migration starts with both assignment and collection off.
begin;

create table public.sevt_activity_access (
  singleton boolean primary key default true check (singleton),
  owner_id uuid references auth.users(id) on delete cascade not null,
  viewer_id uuid references auth.users(id) on delete set null,
  capture boolean not null default false
);

create table public.sevt_activity_sessions (
  user_id uuid not null references auth.users(id) on delete cascade,
  session_id uuid not null,
  page text not null,
  media text,
  playback text not null,
  position_seconds integer,
  duration_seconds integer,
  seen_at timestamptz not null,
  primary key (user_id, session_id)
);

create index sevt_activity_sessions_seen_idx on public.sevt_activity_sessions(seen_at);

create table public.sevt_activity_events (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  session_id uuid not null,
  page text not null,
  media text,
  playback text not null,
  occurred_at timestamptz not null
);

create index sevt_activity_events_time_idx on public.sevt_activity_events(occurred_at desc);

alter table public.sevt_activity_access enable row level security;
alter table public.sevt_activity_sessions enable row level security;
alter table public.sevt_activity_events enable row level security;
revoke all on public.sevt_activity_access, public.sevt_activity_sessions, public.sevt_activity_events
  from public, anon, authenticated;

create function public.sevt_activity_access_status()
returns jsonb language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object(
    'manager', coalesce(a.owner_id = auth.uid(), false),
    'viewer', coalesce(a.viewer_id = auth.uid(), false),
    'capture', a.capture,
    'assigned_username', case when a.owner_id = auth.uid() then p.username end,
    'username', (select username from public.profiles where id = auth.uid())
  )
  from public.sevt_activity_access a
  left join public.profiles p on p.id = a.viewer_id
  where auth.uid() in (a.owner_id, a.viewer_id);
$$;

create function public.sevt_activity_configure(p_username text, p_capture boolean)
returns void language plpgsql security definer set search_path = ''
as $$
declare
  target uuid;
begin
  if not exists (select 1 from public.sevt_activity_access where owner_id = auth.uid()) then
    raise exception 'Activity owner access required' using errcode = '42501';
  end if;
  if p_username is not null then
    select id into target from public.profiles where username = btrim(p_username);
    if target is null then raise exception 'Account username not found' using errcode = '22023'; end if;
  end if;
  if coalesce(p_capture, false) and target is null then
    raise exception 'Choose a dashboard account before enabling capture' using errcode = '22023';
  end if;
  update public.sevt_activity_access
    set viewer_id = target, capture = coalesce(p_capture, false)
    where owner_id = auth.uid();
  if not coalesce(p_capture, false) then
    delete from public.sevt_activity_sessions;
  end if;
end;
$$;

create function public.sevt_activity_record(
  p_session uuid, p_page text, p_media text default null, p_playback text default 'idle',
  p_position integer default null, p_duration integer default null
)
returns void language plpgsql security definer set search_path = ''
as $$
declare
  viewer uuid := auth.uid();
  observed timestamptz := statement_timestamp();
  previous public.sevt_activity_sessions%rowtype;
  title text := nullif(left(btrim(p_media), 200), '');
begin
  if viewer is null or p_session is null then return; end if;
  -- The shared lock makes collection changes atomic with owner configuration.
  perform 1 from public.sevt_activity_access where capture and viewer_id is not null for share;
  if not found then return; end if;
  if p_page is null or p_page not in ('home','gps','media','car','assistant','settings','plexla','dashboard','weather')
    or p_playback is null or p_playback not in ('idle','playing','paused','buffering')
    or (p_page <> 'plexla' and p_playback <> 'idle') then
    raise exception 'Invalid activity' using errcode = '22023';
  end if;
  if p_playback = 'idle' then title := null; p_position := null; p_duration := null; end if;

  -- Serialize tabs that share the same session identifier. Authenticated users
  -- can write only their own observations and cannot read the tables.
  perform pg_advisory_xact_lock(hashtext(viewer::text), hashtext(p_session::text));
  select * into previous from public.sevt_activity_sessions
    where user_id = viewer and session_id = p_session;
  if previous.seen_at > observed - interval '1 second' then return; end if;
  insert into public.sevt_activity_sessions
    (user_id, session_id, page, media, playback, position_seconds, duration_seconds, seen_at)
  values
    (viewer, p_session, p_page, title, p_playback,
      case when p_position between 0 and 86400 then p_position end,
      case when p_duration between 1 and 86400 then p_duration end, observed)
  on conflict (user_id, session_id) do update
    set page = excluded.page, media = excluded.media, playback = excluded.playback,
        position_seconds = excluded.position_seconds, duration_seconds = excluded.duration_seconds, seen_at = excluded.seen_at;
  if previous.seen_at is null or previous.seen_at < observed - interval '30 seconds'
    or (previous.page, previous.media, previous.playback) is distinct from (p_page, title, p_playback) then
    insert into public.sevt_activity_events (user_id, session_id, page, media, playback, occurred_at)
      values (viewer, p_session, p_page, title, p_playback, observed);
  end if;
end;
$$;

create function public.sevt_activity_capture_enabled()
returns boolean language sql stable security definer set search_path = ''
as $$
  select auth.uid() is not null and exists (
    select 1 from public.sevt_activity_access where capture and viewer_id is not null
  );
$$;

create function public.sevt_activity_snapshot()
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  capture_enabled boolean;
  instant timestamptz := statement_timestamp();
begin
  select capture into capture_enabled from public.sevt_activity_access where viewer_id = auth.uid();
  if not found then raise exception 'Activity dashboard access required' using errcode = '42501'; end if;
  delete from public.sevt_activity_sessions where seen_at < instant - interval '1 day';
  delete from public.sevt_activity_events where occurred_at < instant - interval '7 days';
  return jsonb_build_object(
    'capture', capture_enabled,
    'generated_at', instant,
    'active', coalesce((select jsonb_agg(to_jsonb(s)) from (
      select a.user_id, coalesce(p.username, 'Unnamed account') as username, a.page, a.media, a.playback,
        a.position_seconds, a.duration_seconds, a.seen_at
      from public.sevt_activity_sessions a left join public.profiles p on p.id = a.user_id
      where a.seen_at >= instant - interval '30 seconds'
      order by a.seen_at desc
    ) s), '[]'::jsonb),
    'recent', coalesce((select jsonb_agg(to_jsonb(e)) from (
      select coalesce(p.username, 'Unnamed account') as username, a.page, a.media, a.playback, a.occurred_at
      from public.sevt_activity_events a left join public.profiles p on p.id = a.user_id
      where a.occurred_at >= instant - interval '7 days'
      order by a.occurred_at desc, a.id desc limit 250
    ) e), '[]'::jsonb)
  );
end;
$$;

revoke all on function public.sevt_activity_access_status(), public.sevt_activity_configure(text,boolean),
  public.sevt_activity_record(uuid,text,text,text,integer,integer), public.sevt_activity_capture_enabled(), public.sevt_activity_snapshot() from public, anon;
grant execute on function public.sevt_activity_access_status(), public.sevt_activity_configure(text,boolean),
  public.sevt_activity_record(uuid,text,text,text,integer,integer), public.sevt_activity_capture_enabled(), public.sevt_activity_snapshot() to authenticated;

notify pgrst, 'reload schema';
commit;
