begin;
alter table public.sevt_announcements
  add column published_at timestamptz not null default now(),
  add column presentation jsonb not null default '{"mode":"default"}'::jsonb;
update public.sevt_announcements set published_at=least(starts_at,updated_at);

create table public.sevt_announcement_views (
  announcement_id bigint references public.sevt_announcements(id) on delete cascade,
  user_id uuid references auth.users(id) on delete cascade,
  primary key(announcement_id,user_id)
);
alter table public.sevt_announcement_views enable row level security;
revoke all on public.sevt_announcement_views from public,anon,authenticated;

create function public.sevt_announcements_claim(p_id bigint,p_audience text,p_present_since timestamptz) returns boolean
language plpgsql security definer set search_path = '' as $$
declare claimed bigint;
begin
  if auth.uid() is null then return false; end if;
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
create function public.sevt_announcements_color_save(p_id bigint,p_title text,p_audience text,p_message text,p_direction text,p_start timestamptz,p_end timestamptz,p_presentation jsonb)
returns bigint language plpgsql security definer set search_path = '' as $$
declare saved bigint;
declare display_mode text := p_presentation->>'mode';
declare colors jsonb := coalesce(p_presentation->'words','{}'::jsonb);
begin
  if not public.sevt_developer_allowed() then
    raise exception 'Developer mode required' using errcode='42501';
  end if;
  if coalesce(p_presentation->>'font','site') not in ('site','serif','mono')
    or coalesce(p_presentation->>'size','18') !~ '^(1[4-9]|[23][0-9]|4[0-8])$'
    or coalesce(jsonb_typeof(p_presentation->'bold'),'boolean') <> 'boolean' then
    raise exception 'Invalid announcement typography' using errcode='22023';
  end if;
  if display_mode is null or display_mode not in ('default','solid','words','rainbow')
    or jsonb_typeof(colors) <> 'object' or pg_column_size(colors) > 4096 then
    raise exception 'Invalid announcement colors' using errcode='22023';
  end if;
  if (display_mode='solid' and coalesce(p_presentation->>'color','') !~ '^#[0-9A-Fa-f]{6}$')
    or (display_mode='words' and exists(select 1 from jsonb_each_text(colors) c where
      c.key !~ '^[0-9]{1,3}$' or c.value is null or c.value !~ '^#[0-9A-Fa-f]{6}$')) then
    raise exception 'Invalid announcement colors' using errcode='22023';
  end if;
  saved := public.sevt_announcements_save(p_id,p_title,p_audience,p_message,p_direction,p_start,p_end);
  update public.sevt_announcements set presentation = jsonb_build_object('mode',display_mode,
      'font',coalesce(p_presentation->>'font','site'),
      'size',coalesce((p_presentation->>'size')::integer,18),
      'bold',coalesce((p_presentation->>'bold')::boolean,false))
    || case display_mode when 'solid' then jsonb_build_object('color',p_presentation->>'color')
      when 'words' then jsonb_build_object('words',colors) else '{}'::jsonb end where id=saved;
  return saved;
end;
$$;

create or replace function public.sevt_announcements_active(p_audience text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(to_jsonb(a) order by a.starts_at,a.id),'[]'::jsonb)
  from (select id,kind,message,direction,starts_at,ends_at,updated_at,presentation,
    greatest(starts_at,published_at) as activated_at from public.sevt_announcements
    where p_audience in ('sevt','plexla') and audience in ('all',p_audience)
    and stopped_at is null and deleted_at is null and starts_at <= now() and ends_at > now()
    order by starts_at desc,id desc limit 20) a;
$$;
create or replace function public.sevt_announcements_list() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.sevt_developer_allowed() then
    raise exception 'Developer mode required' using errcode='42501';
  end if;
  return (select coalesce(jsonb_agg(to_jsonb(a) order by a.id desc),'[]'::jsonb)
    from (select id,title,audience,direction,message,starts_at,ends_at,stopped_at,presentation
      from public.sevt_announcements where kind='notice' and deleted_at is null) a);
end;
$$;
revoke execute on function public.sevt_announcements_claim(bigint,text,timestamptz),
  public.sevt_announcements_color_save(bigint,text,text,text,text,timestamptz,timestamptz,jsonb) from public,anon,authenticated;
grant execute on function public.sevt_announcements_claim(bigint,text,timestamptz),
  public.sevt_announcements_color_save(bigint,text,text,text,text,timestamptz,timestamptz,jsonb) to authenticated;
commit;
