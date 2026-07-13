
-- Baseline: strip all anon privileges from every table in public
DO $$
DECLARE r record;
BEGIN
  FOR r IN
    SELECT c.relname
    FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
    WHERE n.nspname='public' AND c.relkind IN ('r','v','m','f','p')
  LOOP
    EXECUTE format('REVOKE ALL ON public.%I FROM anon', r.relname);
  END LOOP;
END $$;

-- Re-grant SELECT to anon on truly-public content
DO $$
DECLARE t text;
  public_read text[] := ARRAY[
    'ai_models','badges','blog_authors','blog_categories','blog_comments',
    'blog_post_tags','blog_posts','blog_series','blog_tags','categories',
    'changelog_entries','cms_page_blocks','cms_pages','collection_tools','collections',
    'doc_page_links','doc_pages','doc_sections','doc_spaces','evidence_artifacts',
    'faqs','feature_flags','feature_requests','features','forum_categories',
    'forum_posts','forum_threads','listing_versions','marketplace_listings',
    'media_asset_tags','media_assets','media_tags','media_variants',
    'redirects','roadmap_items','search_documents','search_stopwords','search_synonyms',
    'seo_metadata','site_settings','subprocessors','tags','tenant_domains','tenant_regions',
    'tool_categories','tool_faqs','tool_ratings','tool_related','tool_screenshots',
    'tool_tags','tools',
    'blog_post_like_counts','listing_review_stats','tool_ratings_public','tenants_public'
  ];
BEGIN
  FOREACH t IN ARRAY public_read LOOP
    BEGIN
      EXECUTE format('GRANT SELECT ON public.%I TO anon', t);
    EXCEPTION WHEN undefined_table THEN
      RAISE NOTICE 'skip missing %', t;
    END;
  END LOOP;
END $$;

-- Anon INSERT for anonymous page-view tracking
GRANT INSERT ON public.blog_post_views TO anon;
