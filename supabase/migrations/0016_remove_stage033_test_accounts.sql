-- Stage 03.3 — remove every controlled ITDM verification account.
-- Each run creates a timestamped address; the pattern covers all of them.
delete from auth.users where email like 'sevt.stage033.itdm%@example.com';
delete from auth.users where email = 'sevt.stage032.itdm@example.com';
