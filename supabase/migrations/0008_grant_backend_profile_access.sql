-- ============================================================
-- Stage 03.1 — grant the trusted backend role access to the tables the
-- secure identifier function needs.
--
-- Finding: this project uses Supabase's new API key format (sb_secret_...).
-- The Edge Function's service key resolved to a role without SELECT on
-- public.profiles, so username resolution failed with
--   42501 permission denied for table profiles
-- while the email path (which never reads the table) still worked.
--
-- Only the backend role is granted, and only what it needs. Client roles
-- remain unable to read other accounts' profiles (RLS + no grants).
-- ============================================================

grant usage on schema public to service_role;
grant select on public.profiles to service_role;

-- The audit table is service-role only; allow it to record attempts.
grant select, insert on public.auth_identifier_attempts to service_role;
grant usage, select on sequence public.auth_identifier_attempts_id_seq to service_role;

-- Explicitly ensure client roles cannot read the audit table.
revoke all on public.auth_identifier_attempts from anon, authenticated;
revoke all on sequence public.auth_identifier_attempts_id_seq from anon, authenticated;
