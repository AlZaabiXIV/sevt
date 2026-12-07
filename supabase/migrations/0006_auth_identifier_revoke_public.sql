-- ============================================================
-- Stage 03.1 — corrective revocation for identifier lookup functions.
--
-- Migration 0005 revoked EXECUTE from the anon and authenticated roles, but
-- PostgreSQL grants EXECUTE on new functions to PUBLIC by default. The anon
-- role therefore still inherited the privilege through PUBLIC, so
-- public.email_for_username and public.username_for_email remained callable by
-- unauthenticated clients (verified live: HTTP 200).
--
-- This migration revokes the inherited PUBLIC grant. It is idempotent.
-- ============================================================

revoke execute on function public.email_for_username(text) from public;
revoke execute on function public.username_for_email(text) from public;
revoke execute on function public.email_for_username(text) from anon;
revoke execute on function public.email_for_username(text) from authenticated;
revoke execute on function public.username_for_email(text) from anon;
revoke execute on function public.username_for_email(text) from authenticated;

-- Safety net: if either function is ever recreated, remove the default grant
-- for future objects in this schema.
alter default privileges in schema public revoke execute on functions from public;

-- The non-sensitive availability helper remains usable by clients.
grant execute on function public.username_available(text) to anon, authenticated;

-- Audit table must never be reachable by client roles.
revoke all on public.auth_identifier_attempts from public;
revoke all on public.auth_identifier_attempts from anon, authenticated;
revoke all on sequence public.auth_identifier_attempts_id_seq from public;
revoke all on sequence public.auth_identifier_attempts_id_seq from anon, authenticated;

-- Keep the pruning helper restricted to the service role.
revoke execute on function public.prune_auth_identifier_attempts() from public;
revoke execute on function public.prune_auth_identifier_attempts() from anon, authenticated;
