-- Stage 03.3 — refresh PostgREST's schema cache after ITDM signature changes.
-- Dropping and recreating functions with new parameter lists leaves the REST
-- layer's cached signatures stale until it is told to reload.
notify pgrst, 'reload schema';
