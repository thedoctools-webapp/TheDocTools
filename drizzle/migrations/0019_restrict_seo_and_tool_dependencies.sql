REVOKE ALL PRIVILEGES ON TABLE public.seo_content_chunks FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.seo_content_chunks TO authenticated;
GRANT ALL ON TABLE public.seo_content_chunks TO service_role;
DROP POLICY IF EXISTS "seo_chunks read" ON public.seo_content_chunks;

REVOKE ALL PRIVILEGES ON TABLE public.tool_dependencies FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.tool_dependencies TO authenticated;
GRANT ALL ON TABLE public.tool_dependencies TO service_role;
DROP POLICY IF EXISTS tool_deps_public_read ON public.tool_dependencies;