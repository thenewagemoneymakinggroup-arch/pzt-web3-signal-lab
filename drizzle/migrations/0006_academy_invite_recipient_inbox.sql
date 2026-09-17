-- Recipients can read and accept the invitations addressed to their own email,
-- so invites can be opened inside the app while email delivery is pending.
CREATE POLICY "Recipients can read invitations to their email"
ON public.academy_invites
FOR SELECT
TO authenticated
USING (lower(email) = lower(coalesce(auth.jwt() ->> 'email', '')));

CREATE POLICY "Recipients can accept invitations to their email"
ON public.academy_invites
FOR UPDATE
TO authenticated
USING (lower(email) = lower(coalesce(auth.jwt() ->> 'email', '')))
WITH CHECK (lower(email) = lower(coalesce(auth.jwt() ->> 'email', '')));