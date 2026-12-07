-- ============================================================
-- Stage 03.1 — remove the username-availability enumeration surface.
--
-- public.username_available(text) returns false when a username exists, which
-- lets an unauthenticated caller enumerate registered usernames. The SEVT web
-- and Android clients do not use it, so access is revoked for client roles.
-- ============================================================

revoke execute on function public.username_available(text) from public;
revoke execute on function public.username_available(text) from anon;
revoke execute on function public.username_available(text) from authenticated;
