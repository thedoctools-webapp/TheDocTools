REVOKE SELECT ON public.blog_authors FROM authenticated;
REVOKE SELECT (user_id) ON public.blog_authors FROM authenticated;
GRANT SELECT (id, slug, name, bio, avatar_url, twitter, website, created_at, updated_at)
  ON public.blog_authors TO authenticated;

DO $$
DECLARE
  original_role text := current_user;
  author_name text;
  linked_account uuid;
BEGIN
  IF has_table_privilege('authenticated', 'public.blog_authors', 'SELECT') THEN
    RAISE EXCEPTION 'self-test failed: authenticated still has whole-table read access';
  END IF;
  IF has_column_privilege('authenticated', 'public.blog_authors', 'user_id', 'SELECT') THEN
    RAISE EXCEPTION 'self-test failed: internal account identifier remains readable';
  END IF;
  IF NOT has_column_privilege('authenticated', 'public.blog_authors', 'name', 'SELECT')
     OR NOT has_column_privilege('authenticated', 'public.blog_authors', 'bio', 'SELECT')
     OR NOT has_column_privilege('authenticated', 'public.blog_authors', 'website', 'SELECT') THEN
    RAISE EXCEPTION 'self-test failed: public author fields are not readable';
  END IF;

  PERFORM set_config('role', 'authenticated', true);
  SELECT name INTO author_name FROM public.blog_authors LIMIT 1;
  BEGIN
    SELECT user_id INTO linked_account FROM public.blog_authors LIMIT 1;
    RAISE EXCEPTION 'self-test failed: simulated signed-in user read the account identifier';
  EXCEPTION WHEN insufficient_privilege THEN
    NULL;
  END;
  PERFORM set_config('role', original_role, true);
END $$;