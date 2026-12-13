begin;
create table public.sevt_plexla_hidden_libraries (
  section text primary key check (section ~ '^[0-9]{1,20}$')
);
alter table public.sevt_plexla_hidden_libraries enable row level security;
revoke all on public.sevt_plexla_hidden_libraries from public, anon, authenticated;

create function public.sevt_plexla_library_visibility() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'hidden', (select coalesce(jsonb_agg(section order by section), '[]'::jsonb)
               from public.sevt_plexla_hidden_libraries),
    'can_manage', public.sevt_developer_allowed()
  );
$$;

create function public.sevt_plexla_set_library_visibility(p_section text, p_hidden boolean)
returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  if not public.sevt_developer_allowed() then
    raise exception 'Developer mode required' using errcode = '42501';
  end if;
  if p_section is null or p_section !~ '^[0-9]{1,20}$' or p_hidden is null then
    raise exception 'Invalid library selection' using errcode = '22023';
  end if;
  if p_hidden then
    insert into public.sevt_plexla_hidden_libraries (section) values (p_section) on conflict do nothing;
  else
    delete from public.sevt_plexla_hidden_libraries where section = p_section;
  end if;
  return public.sevt_plexla_library_visibility();
end;
$$;

revoke execute on function public.sevt_plexla_library_visibility(),
  public.sevt_plexla_set_library_visibility(text, boolean) from public, anon;
grant execute on function public.sevt_plexla_library_visibility(),
  public.sevt_plexla_set_library_visibility(text, boolean) to authenticated;
commit;
