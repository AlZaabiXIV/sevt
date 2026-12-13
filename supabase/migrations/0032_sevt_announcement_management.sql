begin;
alter table public.sevt_announcements
  add column title text check (char_length(title) between 1 and 100),
  add column stopped_at timestamptz,
  add column deleted_at timestamptz,
  add column updated_at timestamptz not null default now();
update public.sevt_announcements set title = left(message,100) where kind = 'notice';

create or replace function public.sevt_announcements_active(p_audience text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(to_jsonb(a) order by a.starts_at, a.id), '[]'::jsonb)
  from (select id,kind,message,direction,starts_at,ends_at,updated_at from public.sevt_announcements
    where p_audience in ('sevt','plexla') and audience in ('all',p_audience)
    and stopped_at is null and deleted_at is null
    and starts_at <= now() and ends_at > now() order by starts_at desc,id desc limit 20) a;
$$;

create function public.sevt_announcements_list() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.sevt_developer_allowed() then
    raise exception 'Developer mode required' using errcode = '42501';
  end if;
  return (select coalesce(jsonb_agg(to_jsonb(a) order by a.id desc), '[]'::jsonb)
    from (select id,title,audience,direction,message,starts_at,ends_at,stopped_at
      from public.sevt_announcements where kind='notice' and deleted_at is null) a);
end;
$$;

create function public.sevt_announcements_save(p_id bigint,p_title text,p_audience text,p_message text,p_direction text,p_start timestamptz,p_end timestamptz)
returns bigint language plpgsql security definer set search_path = '' as $$
declare saved bigint;
begin
  if not public.sevt_developer_allowed() then
    raise exception 'Developer mode required' using errcode = '42501';
  end if;
  if coalesce(char_length(btrim(p_title)),0) not between 1 and 100
    or coalesce(char_length(btrim(p_message)),0) not between 1 and 500
    or p_audience is null or p_audience not in ('all','sevt','plexla')
    or p_direction is null or p_direction not in ('ltr','rtl')
    or p_start is null or p_end is null or p_end <= p_start or (p_id is null and p_end <= now()) then
    raise exception 'Check the title, message and schedule' using errcode = '22023';
  end if;
  if p_id is null then
    insert into public.sevt_announcements(title,audience,kind,message,direction,starts_at,ends_at)
      values(btrim(p_title),p_audience,'notice',btrim(p_message),p_direction,p_start,p_end) returning id into saved;
  else
    update public.sevt_announcements set title=btrim(p_title),audience=p_audience,message=btrim(p_message),
      direction=p_direction, starts_at=p_start, ends_at=p_end, updated_at=now()
      where id=p_id and kind='notice' and deleted_at is null returning id into saved;
  end if;
  if saved is null then raise exception 'Announcement is no longer available' using errcode = '22023'; end if;
  return saved;
end;
$$;

create function public.sevt_announcements_remove(p_id bigint,p_delete boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.sevt_developer_allowed() then
    raise exception 'Developer mode required' using errcode = '42501';
  end if;
  update public.sevt_announcements set stopped_at=coalesce(stopped_at,now()),
    deleted_at=case when p_delete then now() else null end, updated_at=now()
  where id=p_id and kind='notice' and deleted_at is null;
end;
$$;
revoke execute on function public.sevt_announcements_list(),
  public.sevt_announcements_save(bigint,text,text,text,text,timestamptz,timestamptz),
  public.sevt_announcements_remove(bigint,boolean) from public,anon,authenticated;
grant execute on function public.sevt_announcements_list(),
  public.sevt_announcements_save(bigint,text,text,text,text,timestamptz,timestamptz),
  public.sevt_announcements_remove(bigint,boolean) to authenticated;
commit;
