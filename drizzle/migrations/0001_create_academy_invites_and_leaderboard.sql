CREATE TABLE public.academy_invites (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  inviter_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  email text NOT NULL,
  lesson_id text,
  lesson_title text,
  share_url text,
  accepted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (inviter_id, email, lesson_id)
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.academy_invites TO authenticated;
GRANT ALL ON public.academy_invites TO service_role;

ALTER TABLE public.academy_invites ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Inviters read own academy invites"
ON public.academy_invites FOR SELECT TO authenticated
USING (inviter_id = auth.uid());

CREATE POLICY "Inviters create own academy invites"
ON public.academy_invites FOR INSERT TO authenticated
WITH CHECK (inviter_id = auth.uid());

CREATE POLICY "Inviters update own academy invites"
ON public.academy_invites FOR UPDATE TO authenticated
USING (inviter_id = auth.uid());

CREATE POLICY "Inviters delete own academy invites"
ON public.academy_invites FOR DELETE TO authenticated
USING (inviter_id = auth.uid());

-- Leaderboard: aggregated real quiz results only, with masked learner labels so
-- no full email address is exposed to other learners.
CREATE OR REPLACE FUNCTION public.academy_leaderboard()
RETURNS TABLE (
  learner text,
  is_me boolean,
  lessons_passed integer,
  quiz_score integer,
  quiz_total integer,
  last_activity timestamptz
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    CASE
      WHEN u.email IS NULL THEN 'Learner'
      ELSE left(split_part(u.email, '@', 1), 2) || '***@' || split_part(u.email, '@', 2)
    END AS learner,
    p.user_id = auth.uid() AS is_me,
    COUNT(*) FILTER (WHERE p.completed)::int AS lessons_passed,
    COALESCE(SUM(p.quiz_score), 0)::int AS quiz_score,
    COALESCE(SUM(p.quiz_total), 0)::int AS quiz_total,
    MAX(p.updated_at) AS last_activity
  FROM public.academy_progress p
  LEFT JOIN auth.users u ON u.id = p.user_id
  GROUP BY p.user_id, u.email
  ORDER BY 3 DESC, 4 DESC, 6 ASC
  LIMIT 50
$$;

REVOKE ALL ON FUNCTION public.academy_leaderboard() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.academy_leaderboard() TO authenticated;