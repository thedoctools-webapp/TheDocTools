REVOKE SELECT ON public.blog_authors FROM anon;
GRANT SELECT (id, slug, name, bio, avatar_url, twitter, website, created_at, updated_at) ON public.blog_authors TO anon;