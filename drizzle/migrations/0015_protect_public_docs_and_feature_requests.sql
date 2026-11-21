DROP POLICY IF EXISTS "public read doc_sections" ON public.doc_sections;
CREATE POLICY "Public read sections with published pages" ON public.doc_sections
  FOR SELECT TO anon, authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.doc_pages AS p
      WHERE p.section_id = doc_sections.id
        AND p.status = 'published'
        AND p.deleted_at IS NULL
    )
  );

REVOKE SELECT ON TABLE public.feature_requests FROM anon;
GRANT SELECT, INSERT, UPDATE ON TABLE public.feature_requests TO authenticated;
GRANT ALL ON TABLE public.feature_requests TO service_role;

DROP POLICY IF EXISTS "feature_requests public read" ON public.feature_requests;
DROP POLICY IF EXISTS "feature_requests author insert" ON public.feature_requests;
DROP POLICY IF EXISTS "feature_requests author update" ON public.feature_requests;
CREATE POLICY "Administrators read feature request moderation data" ON public.feature_requests
  FOR SELECT TO authenticated
  USING (public.has_permission(auth.uid(), 'admin.access'));
CREATE POLICY "Authors submit open feature requests" ON public.feature_requests
  FOR INSERT TO authenticated
  WITH CHECK (
    auth.uid() = author_id
    AND status = 'open'
    AND vote_count = 0
    AND roadmap_state = 'submitted'
    AND priority_slug IS NULL
    AND customer_impact = 0
    AND duplicate_of IS NULL
  );
CREATE POLICY "Administrators update feature request status" ON public.feature_requests
  FOR UPDATE TO authenticated
  USING (public.has_permission(auth.uid(), 'admin.access'))
  WITH CHECK (public.has_permission(auth.uid(), 'admin.access'));

CREATE OR REPLACE FUNCTION public.get_public_feature_requests()
RETURNS TABLE (
  id uuid,
  title text,
  slug text,
  description text,
  status text,
  vote_count integer,
  created_at timestamptz
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT f.id, f.title, f.slug, f.description, f.status, f.vote_count, f.created_at
  FROM public.feature_requests AS f
  ORDER BY f.vote_count DESC NULLS LAST, f.created_at DESC
  LIMIT 100;
$$;
REVOKE ALL ON FUNCTION public.get_public_feature_requests() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_public_feature_requests() TO anon, authenticated, service_role;