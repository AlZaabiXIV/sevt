-- ============================================================
-- Stage 03.1 — remove the controlled verification account.
--
-- A single account (sevt.stage031.verify@example.com / username sevtverify031)
-- was created only to prove the deployed username and email sign-in paths end
-- to end. It is not an owner account and holds no data. Deleting the auth user
-- cascades to its profile row. This statement is idempotent.
-- ============================================================

delete from auth.users where email = 'sevt.stage031.verify@example.com';
