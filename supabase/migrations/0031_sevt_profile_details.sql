begin;
create table public.sevt_profile_details (
  user_id uuid primary key references auth.users(id) on delete cascade,
  first_name text check (char_length(first_name) <= 80),
  last_name text check (char_length(last_name) <= 80),
  occupation text check (char_length(occupation) <= 120),
  interests text check (char_length(interests) <= 500)
);
alter table public.sevt_profile_details enable row level security;
revoke all on public.sevt_profile_details from public,anon,authenticated;
create function public.sevt_profile_details_get() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('first_name',first_name,'last_name',last_name,'occupation',occupation,'interests',interests)
  from public.sevt_profile_details where user_id=auth.uid();
$$;
create function public.sevt_profile_details_save(p_first_name text,p_last_name text,p_occupation text,p_interests text)
returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Sign in required' using errcode='42501'; end if;
  insert into public.sevt_profile_details(user_id,first_name,last_name,occupation,interests)
  values(auth.uid(),nullif(btrim(p_first_name),''),nullif(btrim(p_last_name),''),nullif(btrim(p_occupation),''),nullif(btrim(p_interests),''))
  on conflict(user_id) do update set first_name=excluded.first_name,last_name=excluded.last_name,
    occupation=excluded.occupation,interests=excluded.interests;
  return public.sevt_profile_details_get();
end;
$$;
revoke execute on function public.sevt_profile_details_get(),
  public.sevt_profile_details_save(text,text,text,text) from public,anon,authenticated;
grant execute on function public.sevt_profile_details_get(),
  public.sevt_profile_details_save(text,text,text,text) to authenticated;
commit;
