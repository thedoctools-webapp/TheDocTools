REVOKE ALL PRIVILEGES ON TABLE public.domain_contexts FROM anon;
REVOKE ALL PRIVILEGES ON TABLE public.domain_entities FROM anon;
REVOKE ALL PRIVILEGES ON TABLE public.feature_flags FROM anon;
REVOKE ALL PRIVILEGES ON TABLE public.media_tags FROM anon;

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.domain_contexts TO authenticated;
GRANT ALL ON TABLE public.domain_contexts TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.domain_entities TO authenticated;
GRANT ALL ON TABLE public.domain_entities TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.feature_flags TO authenticated;
GRANT ALL ON TABLE public.feature_flags TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.media_tags TO authenticated;
GRANT ALL ON TABLE public.media_tags TO service_role;

ALTER TABLE public.domain_contexts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.domain_entities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.feature_flags ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.media_tags ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Authenticated can view domain contexts" ON public.domain_contexts;
DROP POLICY IF EXISTS "Admins manage domain contexts" ON public.domain_contexts;
CREATE POLICY "Domain administrators manage contexts" ON public.domain_contexts
  FOR ALL TO authenticated
  USING (public.has_permission(auth.uid(), 'admin.access'))
  WITH CHECK (public.has_permission(auth.uid(), 'admin.access'));

DROP POLICY IF EXISTS "Authenticated can view domain entities" ON public.domain_entities;
DROP POLICY IF EXISTS "Admins manage domain entities" ON public.domain_entities;
CREATE POLICY "Domain administrators manage entities" ON public.domain_entities
  FOR ALL TO authenticated
  USING (public.has_permission(auth.uid(), 'admin.access'))
  WITH CHECK (public.has_permission(auth.uid(), 'admin.access'));

DROP POLICY IF EXISTS "Anyone views flags" ON public.feature_flags;
DROP POLICY IF EXISTS "Admins manage flags" ON public.feature_flags;
CREATE POLICY "Feature flag administrators manage definitions" ON public.feature_flags
  FOR ALL TO authenticated
  USING (public.has_permission(auth.uid(), 'admin.access'))
  WITH CHECK (public.has_permission(auth.uid(), 'admin.access'));

CREATE OR REPLACE FUNCTION public.get_public_feature_flags(p_slugs text[] DEFAULT NULL)
RETURNS TABLE (slug text, is_enabled boolean, rollout_percentage integer)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT f.slug, f.is_enabled, f.rollout_percentage
  FROM public.feature_flags AS f
  WHERE f.deleted_at IS NULL
    AND (p_slugs IS NULL OR f.slug = ANY(p_slugs))
  ORDER BY f.slug;
$$;
REVOKE ALL ON FUNCTION public.get_public_feature_flags(text[]) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_public_feature_flags(text[]) TO anon, authenticated;

DROP POLICY IF EXISTS "media_tags read" ON public.media_tags;
DROP POLICY IF EXISTS "media_tags editor write" ON public.media_tags;
CREATE POLICY "Media administrators manage tags" ON public.media_tags
  FOR ALL TO authenticated
  USING (public.has_permission(auth.uid(), 'admin.access'))
  WITH CHECK (public.has_permission(auth.uid(), 'admin.access'));