
-- 1. Revoke EXECUTE on SECURITY DEFINER helper functions from anon/PUBLIC
REVOKE EXECUTE ON FUNCTION public.has_permission(uuid, text) FROM anon, PUBLIC;
REVOKE EXECUTE ON FUNCTION public.log_audit(text, text, text, jsonb) FROM anon, PUBLIC;

-- 2. Revoke anon access on sensitive tables (keep authenticated + service_role)
REVOKE ALL ON public.profiles FROM anon;
REVOKE ALL ON public.user_roles FROM anon;
REVOKE ALL ON public.workspaces FROM anon;
REVOKE ALL ON public.workspace_members FROM anon;
REVOKE ALL ON public.permissions FROM anon;
REVOKE ALL ON public.role_permissions FROM anon;
REVOKE ALL ON public.audit_logs FROM anon;
REVOKE ALL ON public.tool_usage FROM anon;
REVOKE ALL ON public.subscriptions FROM anon;
REVOKE ALL ON public.invoices FROM anon;
REVOKE ALL ON public.payment_methods FROM anon;
REVOKE ALL ON public.coupons FROM anon;
REVOKE ALL ON public.usage_records FROM anon;
REVOKE ALL ON public.email_logs FROM anon;
REVOKE ALL ON public.email_templates FROM anon;
REVOKE ALL ON public.blog_bookmarks FROM anon;
REVOKE ALL ON public.blog_comments FROM anon;
REVOKE ALL ON public.blog_revisions FROM anon;
REVOKE ALL ON public.doc_feedback FROM anon;
REVOKE ALL ON public.tool_related FROM anon;

-- 3. Replace `true` INSERT policies with concrete predicates
DROP POLICY IF EXISTS "anyone log a view" ON public.blog_post_views;
CREATE POLICY "anyone log a view" ON public.blog_post_views
  FOR INSERT WITH CHECK (post_id IS NOT NULL);

DROP POLICY IF EXISTS "anyone submit feedback" ON public.doc_feedback;
CREATE POLICY "anyone submit feedback" ON public.doc_feedback
  FOR INSERT TO authenticated WITH CHECK (page_id IS NOT NULL);

DROP POLICY IF EXISTS "anyone log page view" ON public.page_views;
CREATE POLICY "anyone log page view" ON public.page_views
  FOR INSERT WITH CHECK (path IS NOT NULL AND length(path) <= 2048);

DROP POLICY IF EXISTS "anyone log event" ON public.events;
CREATE POLICY "anyone log event" ON public.events
  FOR INSERT WITH CHECK (name IS NOT NULL AND length(name) <= 128);

-- 4. blog_comments: default to pending; force pending on insert for non-moderators
ALTER TABLE public.blog_comments ALTER COLUMN status SET DEFAULT 'pending';

CREATE OR REPLACE FUNCTION public.enforce_comment_status()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT (
    public.has_role(auth.uid(), 'moderator'::app_role)
    OR public.has_role(auth.uid(), 'admin'::app_role)
    OR public.has_role(auth.uid(), 'super_admin'::app_role)
  ) THEN
    NEW.status := 'pending';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_enforce_comment_status ON public.blog_comments;
CREATE TRIGGER trg_enforce_comment_status
  BEFORE INSERT ON public.blog_comments
  FOR EACH ROW EXECUTE FUNCTION public.enforce_comment_status();

-- 5. blog_post_likes: hide user identities; expose aggregate view
DROP POLICY IF EXISTS "public read likes" ON public.blog_post_likes;
CREATE POLICY "owners read own likes" ON public.blog_post_likes
  FOR SELECT TO authenticated USING (auth.uid() = user_id);

CREATE OR REPLACE VIEW public.blog_post_like_counts
WITH (security_invoker = true) AS
SELECT post_id, count(*)::bigint AS like_count
FROM public.blog_post_likes
GROUP BY post_id;

GRANT SELECT ON public.blog_post_like_counts TO anon, authenticated;

-- 6. tool_ratings: hide reviewer user_id; expose public view without it
DROP POLICY IF EXISTS "Anyone can view ratings" ON public.tool_ratings;
CREATE POLICY "Owners and moderators view ratings" ON public.tool_ratings
  FOR SELECT USING (
    auth.uid() = user_id
    OR public.has_role(auth.uid(), 'moderator'::app_role)
    OR public.has_role(auth.uid(), 'admin'::app_role)
    OR public.has_role(auth.uid(), 'super_admin'::app_role)
  );

CREATE OR REPLACE VIEW public.tool_ratings_public
WITH (security_invoker = true) AS
SELECT id, tool_id, rating, review, created_at, updated_at
FROM public.tool_ratings;

GRANT SELECT ON public.tool_ratings_public TO anon, authenticated;
