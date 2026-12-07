-- Stage 03.4-R2 — remove temporary accounts created by the live device test.
delete from auth.users where email like 'sevt.stage034r2.dev+%@example.com';
