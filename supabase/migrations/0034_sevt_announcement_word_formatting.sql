begin;
alter function public.sevt_announcements_color_save(bigint,text,text,text,text,timestamptz,timestamptz,jsonb)
  rename to sevt_announcements_color_save_internal;
revoke execute on function public.sevt_announcements_color_save_internal(bigint,text,text,text,text,timestamptz,timestamptz,jsonb)
  from public,anon,authenticated;

create function public.sevt_announcements_color_save(p_id bigint,p_title text,p_audience text,p_message text,p_direction text,p_start timestamptz,p_end timestamptz,p_presentation jsonb)
returns bigint language plpgsql security definer set search_path = '' as $$
declare saved bigint;
declare selected_font text := coalesce(p_presentation->>'font','site');
declare allowed_fonts constant text[] := array['site','serif','mono','noto-sans-arabic','noto-naskh-arabic','cairo','tajawal','amiri','plex-arabic'];
declare formats jsonb := coalesce(p_presentation->'wordFormats','{}'::jsonb);
begin
  if not public.sevt_developer_allowed() then
    raise exception 'Developer mode required' using errcode='42501';
  end if;
  if not (selected_font = any(allowed_fonts)) then
    raise exception 'Invalid announcement font' using errcode='22023';
  end if;
  if jsonb_typeof(formats) <> 'object' or pg_column_size(formats) > 18000 then
    raise exception 'Invalid word formatting' using errcode='22023';
  end if;
  if exists (
    select 1 from jsonb_each(formats) as f
    where f.key !~ '^(0|[1-9][0-9]?|1[0-9][0-9]|2[0-4][0-9])$'
      or jsonb_typeof(f.value) <> 'object'
      or (f.value ? 'bold' and coalesce(jsonb_typeof(f.value->'bold'),'') <> 'boolean')
      or (f.value ? 'italic' and coalesce(jsonb_typeof(f.value->'italic'),'') <> 'boolean')
      or (f.value ? 'underline' and coalesce(jsonb_typeof(f.value->'underline'),'') <> 'boolean')
      or (f.value ? 'font' and not (coalesce(f.value->>'font','') = any(allowed_fonts)))
      or (f.value ? 'size' and (jsonb_typeof(f.value->'size') <> 'number'
        or coalesce(f.value->>'size','') !~ '^(1[4-9]|[23][0-9]|4[0-8])$'))
      or (jsonb_typeof(f.value) = 'object' and (f.value - array['bold','italic','underline','size','font']) <> '{}'::jsonb)
  ) then
    raise exception 'Invalid word formatting' using errcode='22023';
  end if;
  saved := public.sevt_announcements_color_save_internal(p_id,p_title,p_audience,p_message,p_direction,p_start,p_end,p_presentation || jsonb_build_object('font','site'));
  update public.sevt_announcements set presentation = presentation || jsonb_build_object('font',selected_font)
    || case when formats <> '{}'::jsonb then jsonb_build_object('wordFormats',formats) else '{}'::jsonb end where id=saved;
  return saved;
end;
$$;
revoke execute on function public.sevt_announcements_color_save(bigint,text,text,text,text,timestamptz,timestamptz,jsonb)
  from public,anon,authenticated;
grant execute on function public.sevt_announcements_color_save(bigint,text,text,text,text,timestamptz,timestamptz,jsonb)
  to authenticated;
commit;
