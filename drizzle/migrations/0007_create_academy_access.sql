CREATE TABLE public.academy_access (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  email text NOT NULL,
  granted_via text NOT NULL DEFAULT 'invitation',
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id)
);

GRANT SELECT, INSERT ON public.academy_access TO authenticated;
GRANT ALL ON public.academy_access TO service_role;

ALTER TABLE public.academy_access ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Learners read their own access" ON public.academy_access
  FOR SELECT TO authenticated USING (auth.uid() = user_id);

CREATE POLICY "Learners record their own access" ON public.academy_access
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);