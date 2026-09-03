-- Sharing saved views with other users -------------------------------------
CREATE TABLE public.saved_view_shares (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  view_id uuid NOT NULL REFERENCES public.saved_views(id) ON DELETE CASCADE,
  owner_id uuid NOT NULL,
  shared_with_email text NOT NULL,
  shared_with_user_id uuid,
  role text NOT NULL DEFAULT 'viewer',
  accepted_at timestamp with time zone,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  UNIQUE (view_id, shared_with_email)
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.saved_view_shares TO authenticated;
GRANT ALL ON public.saved_view_shares TO service_role;

ALTER TABLE public.saved_view_shares ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Owners can view their shares"
  ON public.saved_view_shares FOR SELECT TO authenticated
  USING (auth.uid() = owner_id);

CREATE POLICY "Recipients can view shares addressed to them"
  ON public.saved_view_shares FOR SELECT TO authenticated
  USING (
    shared_with_user_id = auth.uid()
    OR lower(shared_with_email) = lower(coalesce(auth.jwt() ->> 'email', ''))
  );

CREATE POLICY "Owners can create shares for their own views"
  ON public.saved_view_shares FOR INSERT TO authenticated
  WITH CHECK (
    auth.uid() = owner_id
    AND EXISTS (
      SELECT 1 FROM public.saved_views v
      WHERE v.id = view_id AND v.user_id = auth.uid()
    )
  );

CREATE POLICY "Owners can update their shares"
  ON public.saved_view_shares FOR UPDATE TO authenticated
  USING (auth.uid() = owner_id)
  WITH CHECK (auth.uid() = owner_id);

CREATE POLICY "Recipients can accept shares addressed to them"
  ON public.saved_view_shares FOR UPDATE TO authenticated
  USING (lower(shared_with_email) = lower(coalesce(auth.jwt() ->> 'email', '')))
  WITH CHECK (lower(shared_with_email) = lower(coalesce(auth.jwt() ->> 'email', '')));

CREATE POLICY "Owners can delete their shares"
  ON public.saved_view_shares FOR DELETE TO authenticated
  USING (auth.uid() = owner_id);

CREATE TRIGGER update_saved_view_shares_updated_at
  BEFORE UPDATE ON public.saved_view_shares
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE OR REPLACE FUNCTION public.validate_saved_view_share()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NEW.role NOT IN ('viewer', 'editor') THEN
    RAISE EXCEPTION 'role must be viewer or editor';
  END IF;
  NEW.shared_with_email := lower(trim(NEW.shared_with_email));
  IF NEW.shared_with_email = '' THEN
    RAISE EXCEPTION 'shared_with_email is required';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER validate_saved_view_shares
  BEFORE INSERT OR UPDATE ON public.saved_view_shares
  FOR EACH ROW EXECUTE FUNCTION public.validate_saved_view_share();

CREATE INDEX saved_view_shares_email_idx ON public.saved_view_shares (lower(shared_with_email));
CREATE INDEX saved_view_shares_view_idx ON public.saved_view_shares (view_id);

-- Shared recipients may read the underlying saved view ----------------------
CREATE POLICY "Recipients can view shared saved views"
  ON public.saved_views FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.saved_view_shares s
      WHERE s.view_id = saved_views.id
        AND (
          s.shared_with_user_id = auth.uid()
          OR lower(s.shared_with_email) = lower(coalesce(auth.jwt() ->> 'email', ''))
        )
    )
  );

-- History of applied views --------------------------------------------------
CREATE TABLE public.saved_view_history (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id uuid NOT NULL,
  view_id uuid,
  name text NOT NULL,
  description text NOT NULL DEFAULT '',
  config jsonb NOT NULL DEFAULT '{}'::jsonb,
  applied_at timestamp with time zone NOT NULL DEFAULT now(),
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, DELETE ON public.saved_view_history TO authenticated;
GRANT ALL ON public.saved_view_history TO service_role;

ALTER TABLE public.saved_view_history ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own view history"
  ON public.saved_view_history FOR SELECT TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can add to their own view history"
  ON public.saved_view_history FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can clear their own view history"
  ON public.saved_view_history FOR DELETE TO authenticated
  USING (auth.uid() = user_id);

CREATE INDEX saved_view_history_user_applied_idx
  ON public.saved_view_history (user_id, applied_at DESC);