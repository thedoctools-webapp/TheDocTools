DROP POLICY IF EXISTS "seo_redirects public read" ON public.seo_redirects;
DROP POLICY IF EXISTS "seo_redirects read" ON public.seo_redirects;
DROP POLICY IF EXISTS "sitemap_overrides public read" ON public.sitemap_overrides;
REVOKE SELECT ON public.seo_redirects, public.sitemap_overrides FROM anon;