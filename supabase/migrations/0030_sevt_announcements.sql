begin;
create table public.sevt_announcements (
  id bigint generated always as identity primary key,
  audience text not null check (audience in ('sevt','plexla','all')),
  kind text not null check (kind in ('notice','refresh')),
  message text not null check (char_length(message) between 1 and 500),
  direction text not null check (direction in ('ltr','rtl')),
  starts_at timestamptz not null,
  ends_at timestamptz not null check (ends_at > starts_at)
);
alter table public.sevt_announcements enable row level security;
revoke all on public.sevt_announcements from public, anon, authenticated;
create function public.sevt_announcements_active(p_audience text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(to_jsonb(a) order by a.starts_at, a.id), '[]'::jsonb)
  from (select id,kind,message,direction,starts_at,ends_at from public.sevt_announcements
    where p_audience in ('sevt','plexla') and audience in ('all',p_audience)
    and starts_at <= now() and ends_at > now() order by starts_at desc,id desc limit 20) a;
$$;
create function public.sevt_announcements_publish(p_audience text,p_kind text,p_message text,p_direction text,p_start timestamptz,p_end timestamptz)
returns bigint language plpgsql security definer set search_path = '' as $$
declare published bigint;
begin
  if not public.sevt_developer_allowed() then
    raise exception 'Developer mode required' using errcode = '42501';
  end if;
  if p_audience is null or p_audience not in ('sevt','plexla','all') or p_kind is null or p_kind not in ('notice','refresh')
    or p_direction is null or p_direction not in ('ltr','rtl') or coalesce(char_length(btrim(p_message)),0) not between 1 and 500
    or p_start is null or p_end is null or p_end <= greatest(p_start,now()) then
    raise exception 'Enter a message and an end time after the start and current time' using errcode = '22023';
  end if;
  insert into public.sevt_announcements(audience,kind,message,direction,starts_at,ends_at)
    values(p_audience,p_kind,btrim(p_message),p_direction,p_start,p_end) returning id into published;
  return published;
end;
$$;
revoke execute on function public.sevt_announcements_active(text),
  public.sevt_announcements_publish(text,text,text,text,timestamptz,timestamptz) from public,anon,authenticated;
grant execute on function public.sevt_announcements_active(text) to anon,authenticated;
grant execute on function public.sevt_announcements_publish(text,text,text,text,timestamptz,timestamptz) to authenticated;
commit;
