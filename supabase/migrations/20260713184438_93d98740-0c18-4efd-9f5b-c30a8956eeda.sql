
DO $$
DECLARE
  t text;
  parts text[];
  targets text[] := ARRAY[
    'blog_authors|editors manage blog_authors',
    'blog_authors|authors update self',
    'blog_bookmarks|users unbookmark own',
    'blog_bookmarks|users bookmark own',
    'blog_bookmarks|users read own bookmarks',
    'blog_categories|editors manage blog_categories',
    'blog_comments|users delete own comment',
    'blog_comments|users insert own comment',
    'blog_comments|moderators moderate comments',
    'blog_comments|users update own comment',
    'blog_post_likes|users unlike own',
    'blog_post_likes|users like own',
    'blog_post_tags|authors manage post tags',
    'blog_post_views|admins read views',
    'blog_posts|authors write posts',
    'blog_revisions|authors write revisions',
    'blog_revisions|authors read revisions',
    'blog_series|editors manage blog_series',
    'blog_tags|editors manage blog_tags',
    'categories|Editors can manage categories',
    'changelog_entries|Admins manage changelog',
    'doc_feedback|admins read feedback',
    'doc_page_links|editors manage doc links',
    'doc_pages|editors manage doc pages',
    'doc_sections|editors manage doc_sections',
    'doc_spaces|editors manage doc_spaces',
    'email_logs|admins read email logs',
    'email_templates|admins manage templates',
    'email_templates|admins read templates',
    'features|admins manage features',
    'redirects|editors manage redirects',
    'seo_metadata|editors manage seo',
    'site_settings|admins manage settings',
    'site_settings_history|admins read settings history',
    'tool_faqs|Editors can manage FAQs',
    'tool_ratings|Users can delete own rating',
    'tool_ratings|Users can insert own rating',
    'tool_ratings|Users can update own rating',
    'tool_related|Editors can manage related tools',
    'tool_screenshots|Editors can manage screenshots',
    'tool_versions|Editors can manage tool versions',
    'tools|Editors can manage tools',
    'workspace_members|Members can view workspace members'
  ];
BEGIN
  FOREACH t IN ARRAY targets LOOP
    parts := string_to_array(t, '|');
    BEGIN
      EXECUTE format('ALTER POLICY %I ON public.%I TO authenticated', parts[2], parts[1]);
    EXCEPTION WHEN undefined_object THEN
      RAISE NOTICE 'skip missing policy %.%', parts[1], parts[2];
    END;
  END LOOP;
END $$;
