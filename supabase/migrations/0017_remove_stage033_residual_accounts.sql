-- Stage 03.3 — remove any residual controlled ITDM accounts from test runs.
delete from auth.users where email like 'sevt.stage033.itdm%@example.com';
