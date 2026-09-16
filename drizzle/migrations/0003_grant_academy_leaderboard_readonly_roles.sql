DO $$
DECLARE r text;
BEGIN
  FOR r IN SELECT rolname FROM pg_roles WHERE rolname IN ('anon','postgres','supabase_read_only_user','authenticator','dashboard_user') LOOP
    EXECUTE format('GRANT EXECUTE ON FUNCTION public.academy_leaderboard() TO %I', r);
  END LOOP;
END $$;