-- Stage 03.4-R3 — remove temporary AI-hub storage test accounts.
delete from auth.users where email like 'sevt.stage034r3.ai+%@example.com';
