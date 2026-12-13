begin;
alter function public.sevt_announcements_color_save(bigint,text,text,text,text,timestamptz,timestamptz,jsonb)
  rename to sevt_announcements_color_save_words_internal;
revoke execute on function public.sevt_announcements_color_save_words_internal(bigint,text,text,text,text,timestamptz,timestamptz,jsonb)
  from public,anon,authenticated;

create function public.sevt_announcement_validate_runs(p_runs jsonb,p_limit integer) returns void
language plpgsql set search_path='' as $$
declare r jsonb;
declare last_end integer := 0;
declare s integer;
declare e integer;
begin
  if jsonb_typeof(p_runs) <> 'array' or jsonb_array_length(p_runs) > p_limit then
    raise exception 'Invalid announcement selection formatting' using errcode='22023';
  end if;
  for r in select value from jsonb_array_elements(p_runs) loop
    if jsonb_typeof(r) <> 'object' or (r - array['start','end','bold','italic','underline','size','font','color']) <> '{}'::jsonb
      or coalesce(jsonb_typeof(r->'start'),'') <> 'number' or coalesce(r->>'start','') !~ '^[0-9]{1,3}$'
      or coalesce(jsonb_typeof(r->'end'),'') <> 'number' or coalesce(r->>'end','') !~ '^[0-9]{1,3}$'
      or (r ? 'bold' and jsonb_typeof(r->'bold') <> 'boolean')
      or (r ? 'italic' and jsonb_typeof(r->'italic') <> 'boolean')
      or (r ? 'underline' and jsonb_typeof(r->'underline') <> 'boolean')
      or (r ? 'size' and (jsonb_typeof(r->'size') <> 'number' or coalesce(r->>'size','') !~ '^(1[4-9]|[23][0-9]|4[0-8])$'))
      or (r ? 'color' and coalesce(r->>'color','') !~ '^#[0-9A-Fa-f]{6}$')
      or (r ? 'font' and coalesce(r->>'font','') not in ('site','serif','mono','noto-sans-arabic','noto-naskh-arabic','cairo','tajawal','amiri','plex-arabic')) then
      raise exception 'Invalid announcement selection formatting' using errcode='22023';
    end if;
    s := (r->>'start')::integer;
    e := (r->>'end')::integer;
    if s < last_end or e <= s or e > p_limit then
      raise exception 'Invalid announcement selection range' using errcode='22023';
    end if;
    last_end := e;
  end loop;
end;
$$;

create function public.sevt_announcements_color_save(p_id bigint,p_title text,p_audience text,p_message text,p_direction text,p_start timestamptz,p_end timestamptz,p_presentation jsonb)
returns bigint language plpgsql security definer set search_path='' as $$
declare saved bigint;
declare title_runs jsonb := coalesce(p_presentation->'titleRuns','[]'::jsonb);
declare message_runs jsonb := coalesce(p_presentation->'messageRuns','[]'::jsonb);
begin
  if not public.sevt_developer_allowed() then
    raise exception 'Developer mode required' using errcode='42501';
  end if;
  perform public.sevt_announcement_validate_runs(title_runs,100);
  perform public.sevt_announcement_validate_runs(message_runs,500);
  saved := public.sevt_announcements_color_save_words_internal(p_id,p_title,p_audience,p_message,p_direction,p_start,p_end,p_presentation);
  update public.sevt_announcements set presentation=presentation ||
    jsonb_build_object('titleRuns',title_runs,'messageRuns',message_runs)
    where id=saved;
  return saved;
end;
$$;

revoke execute on function public.sevt_announcement_validate_runs(jsonb,integer),
  public.sevt_announcements_color_save(bigint,text,text,text,text,timestamptz,timestamptz,jsonb) from public,anon,authenticated;
grant execute on function public.sevt_announcements_color_save(bigint,text,text,text,text,timestamptz,timestamptz,jsonb) to authenticated;
create table public.sevt_announcement_settings (
  singleton boolean primary key default true check(singleton),
  enabled boolean not null default true
);
insert into public.sevt_announcement_settings default values;
alter table public.sevt_announcement_settings enable row level security;
revoke all on public.sevt_announcement_settings from public,anon,authenticated;

create function public.sevt_announcements_enabled() returns boolean
language sql stable security definer set search_path='' as $$
  select enabled from public.sevt_announcement_settings where singleton;
$$;

create function public.sevt_announcements_toggle(p_enabled boolean) returns boolean
language plpgsql security definer set search_path='' as $$
begin
  if not public.sevt_developer_allowed() then
    raise exception 'Developer mode required' using errcode='42501';
  end if;
  update public.sevt_announcement_settings set enabled=p_enabled where singleton;
  return p_enabled;
end;
$$;

create or replace function public.sevt_announcements_active(p_audience text) returns jsonb
language sql stable security definer set search_path='' as $$
  select coalesce(jsonb_agg(to_jsonb(a) order by a.starts_at,a.id),'[]'::jsonb)
  from (select id,kind,message,direction,starts_at,ends_at,updated_at,presentation,
    greatest(starts_at,published_at) as activated_at from public.sevt_announcements
    where p_audience in ('sevt','plexla') and audience in ('all',p_audience)
    and (kind='refresh' or public.sevt_announcements_enabled())
    and stopped_at is null and deleted_at is null and starts_at <= now() and ends_at > now()
    order by starts_at desc,id desc limit 20) a;
$$;
revoke execute on function public.sevt_announcements_enabled(), public.sevt_announcements_toggle(boolean) from public,anon,authenticated;
grant execute on function public.sevt_announcements_enabled(), public.sevt_announcements_toggle(boolean) to authenticated;

create or replace function public.sevt_announcements_claim(p_id bigint,p_audience text,p_present_since timestamptz) returns boolean
language plpgsql security definer set search_path = '' as $$
declare claimed bigint;
begin
  if auth.uid() is null or not public.sevt_announcements_enabled() then return false; end if;
  insert into public.sevt_announcement_views(announcement_id,user_id)
    select id,auth.uid() from public.sevt_announcements
    where id=p_id and kind='notice' and p_audience in ('sevt','plexla') and audience in ('all',p_audience)
    and p_present_since < greatest(starts_at,published_at)
    and greatest(starts_at,published_at) <= now() and ends_at > now()
    and stopped_at is null and deleted_at is null
  on conflict do nothing returning announcement_id into claimed;
  return claimed is not null;
end;
$$;
commit;
