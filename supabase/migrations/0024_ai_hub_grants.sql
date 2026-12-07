-- Stage 03.4-R3 — allow the Edge Function service role to manage AI configs.
grant select, insert, update, delete on public.ai_configs to service_role;
notify pgrst, 'reload schema';
delete from auth.users where email like 'sevt.stage034r3.ai+%@example.com';
