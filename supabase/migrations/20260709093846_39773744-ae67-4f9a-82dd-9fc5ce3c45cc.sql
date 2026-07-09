
ALTER TABLE public.workspace_members
  ADD COLUMN IF NOT EXISTS invite_token TEXT UNIQUE,
  ADD COLUMN IF NOT EXISTS invite_expires_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS invited_by UUID;

CREATE INDEX IF NOT EXISTS idx_workspace_members_invite_token ON public.workspace_members(invite_token) WHERE invite_token IS NOT NULL;

-- Allow anon to look up their own invite by token (needed for accept page before sign-in)
DROP POLICY IF EXISTS "Anyone with token can view invite" ON public.workspace_members;
CREATE POLICY "Anyone with token can view invite"
  ON public.workspace_members
  FOR SELECT
  TO anon, authenticated
  USING (invite_token IS NOT NULL AND status = 'pending' AND invite_expires_at > now());

GRANT SELECT ON public.workspace_members TO anon;

-- Accept invite: caller must be authenticated and email must match
CREATE OR REPLACE FUNCTION public.accept_workspace_invite(_token TEXT)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _row public.workspace_members%ROWTYPE;
  _email TEXT;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'not authenticated'; END IF;

  SELECT email INTO _email FROM auth.users WHERE id = auth.uid();

  SELECT * INTO _row FROM public.workspace_members
   WHERE invite_token = _token AND status = 'pending' AND invite_expires_at > now()
   FOR UPDATE;

  IF NOT FOUND THEN RAISE EXCEPTION 'invalid or expired invite'; END IF;
  IF LOWER(_row.invited_email) <> LOWER(_email) THEN RAISE EXCEPTION 'invite email does not match'; END IF;

  UPDATE public.workspace_members
     SET user_id = auth.uid(),
         status = 'active',
         invite_token = NULL,
         invite_expires_at = NULL
   WHERE id = _row.id;

  RETURN _row.workspace_id;
END;
$$;

GRANT EXECUTE ON FUNCTION public.accept_workspace_invite(TEXT) TO authenticated;
