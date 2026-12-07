-- ============================================================
-- Stage 03.2 — remove the controlled ITDM verification account.
-- The account below was created only to prove device registration, grants,
-- target-bound claiming, expiry and revocation end to end. Deleting the auth
-- user cascades to its devices, grants, codes and commands. Idempotent.
-- ============================================================
delete from auth.users where email = 'sevt.stage032.itdm@example.com';
