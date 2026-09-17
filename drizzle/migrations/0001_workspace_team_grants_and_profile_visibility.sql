GRANT SELECT, INSERT, UPDATE ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.user_roles TO authenticated;
GRANT ALL ON public.user_roles TO service_role;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.workspaces TO authenticated;
GRANT ALL ON public.workspaces TO service_role;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.workspace_members TO authenticated;
GRANT ALL ON public.workspace_members TO service_role;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy
    WHERE polrelid = 'public.profiles'::regclass
      AND polname = 'Members can view co-member profiles'
  ) THEN
    CREATE POLICY "Members can view co-member profiles"
      ON public.profiles
      FOR SELECT
      TO authenticated
      USING (
        id IN (
          SELECT wm.user_id
          FROM public.workspace_members wm
          WHERE wm.workspace_id IN (SELECT public.user_workspace_ids(auth.uid()))
        )
      );
  END IF;
END $$;