-- Stage 03.4-R2 — expose the corrected device functions to PostgREST.
notify pgrst, 'reload schema';

-- Remove temporary accounts created by the Stage 03.4-R2 live device test.
delete from auth.users where email like 'sevt.stage034r2.dev+%@example.com';
