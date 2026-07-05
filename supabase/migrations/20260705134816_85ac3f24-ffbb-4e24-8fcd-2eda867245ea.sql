
-- ============ Notification trigger helpers ============
CREATE OR REPLACE FUNCTION public.notify_new_blog_comment()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE post_author uuid;
BEGIN
  SELECT author_id INTO post_author FROM public.blog_posts WHERE id = NEW.post_id;
  IF post_author IS NULL OR post_author = NEW.user_id THEN RETURN NEW; END IF;
  INSERT INTO public.notifications (user_id, type, title, body, link, payload)
  VALUES (
    post_author, 'blog_comment', 'New comment on your post',
    LEFT(COALESCE(NEW.body, ''), 140),
    '/blog',
    jsonb_build_object('post_id', NEW.post_id, 'comment_id', NEW.id)
  );
  RETURN NEW;
END; $$;

DROP TRIGGER IF EXISTS trg_notify_new_blog_comment ON public.blog_comments;
CREATE TRIGGER trg_notify_new_blog_comment
AFTER INSERT ON public.blog_comments
FOR EACH ROW EXECUTE FUNCTION public.notify_new_blog_comment();

CREATE OR REPLACE FUNCTION public.notify_new_follow()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE follower_name text;
BEGIN
  IF NEW.follower_id = NEW.followee_id THEN RETURN NEW; END IF;
  SELECT COALESCE(full_name, email) INTO follower_name FROM public.profiles WHERE id = NEW.follower_id;
  INSERT INTO public.notifications (user_id, type, title, body, link, payload)
  VALUES (
    NEW.followee_id, 'follow', 'New follower',
    COALESCE(follower_name, 'Someone') || ' started following you',
    '/dashboard',
    jsonb_build_object('follower_id', NEW.follower_id)
  );
  RETURN NEW;
END; $$;

DROP TRIGGER IF EXISTS trg_notify_new_follow ON public.follows;
CREATE TRIGGER trg_notify_new_follow
AFTER INSERT ON public.follows
FOR EACH ROW EXECUTE FUNCTION public.notify_new_follow();

CREATE OR REPLACE FUNCTION public.notify_forum_post_upvote()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE post_author uuid;
BEGIN
  IF NEW.value <= 0 THEN RETURN NEW; END IF;
  SELECT user_id INTO post_author FROM public.forum_posts WHERE id = NEW.post_id;
  IF post_author IS NULL OR post_author = NEW.user_id THEN RETURN NEW; END IF;
  INSERT INTO public.notifications (user_id, type, title, body, link, payload)
  VALUES (
    post_author, 'forum_upvote', 'Someone upvoted your post', NULL, '/community',
    jsonb_build_object('post_id', NEW.post_id, 'voter_id', NEW.user_id)
  );
  RETURN NEW;
END; $$;

DROP TRIGGER IF EXISTS trg_notify_forum_post_upvote ON public.forum_post_votes;
CREATE TRIGGER trg_notify_forum_post_upvote
AFTER INSERT ON public.forum_post_votes
FOR EACH ROW EXECUTE FUNCTION public.notify_forum_post_upvote();

CREATE OR REPLACE FUNCTION public.notify_ai_run_finished()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.status IN ('succeeded','failed') AND (OLD.status IS DISTINCT FROM NEW.status) AND NEW.user_id IS NOT NULL THEN
    INSERT INTO public.notifications (user_id, type, title, body, link, payload)
    VALUES (
      NEW.user_id,
      CASE WHEN NEW.status='succeeded' THEN 'ai_run_success' ELSE 'ai_run_failed' END,
      CASE WHEN NEW.status='succeeded' THEN 'AI run complete' ELSE 'AI run failed' END,
      LEFT(COALESCE(NEW.error, NEW.output::text, ''), 140),
      '/dashboard',
      jsonb_build_object('run_id', NEW.id, 'model', NEW.model)
    );
  END IF;
  RETURN NEW;
END; $$;

DROP TRIGGER IF EXISTS trg_notify_ai_run_finished ON public.ai_runs;
CREATE TRIGGER trg_notify_ai_run_finished
AFTER UPDATE ON public.ai_runs
FOR EACH ROW EXECUTE FUNCTION public.notify_ai_run_finished();

REVOKE EXECUTE ON FUNCTION public.notify_new_blog_comment(),
  public.notify_new_follow(), public.notify_forum_post_upvote(),
  public.notify_ai_run_finished() FROM anon, authenticated;

-- Realtime for notifications
DO $$ BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.notifications;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- ============ Analytics rollup schedule (hourly) ============
CREATE EXTENSION IF NOT EXISTS pg_cron;

DO $$ BEGIN
  PERFORM cron.unschedule('rollup-analytics-hourly');
EXCEPTION WHEN OTHERS THEN NULL;
END $$;

SELECT cron.schedule(
  'rollup-analytics-hourly',
  '0 * * * *',
  $$
    SELECT public.rollup_events_daily(((now() AT TIME ZONE 'utc'))::date);
    SELECT public.rollup_page_views_daily(((now() AT TIME ZONE 'utc'))::date);
  $$
);

-- ============ Storage policies for project-files bucket ============
DROP POLICY IF EXISTS "project_files_read_own" ON storage.objects;
DROP POLICY IF EXISTS "project_files_insert_own" ON storage.objects;
DROP POLICY IF EXISTS "project_files_update_own" ON storage.objects;
DROP POLICY IF EXISTS "project_files_delete_own" ON storage.objects;

CREATE POLICY "project_files_read_own"
ON storage.objects FOR SELECT TO authenticated
USING (
  bucket_id = 'project-files'
  AND EXISTS (
    SELECT 1 FROM public.projects p
    WHERE p.id::text = (storage.foldername(name))[1]
      AND p.owner_id = auth.uid()
  )
);
CREATE POLICY "project_files_insert_own"
ON storage.objects FOR INSERT TO authenticated
WITH CHECK (
  bucket_id = 'project-files'
  AND EXISTS (
    SELECT 1 FROM public.projects p
    WHERE p.id::text = (storage.foldername(name))[1]
      AND p.owner_id = auth.uid()
  )
);
CREATE POLICY "project_files_update_own"
ON storage.objects FOR UPDATE TO authenticated
USING (
  bucket_id = 'project-files'
  AND EXISTS (
    SELECT 1 FROM public.projects p
    WHERE p.id::text = (storage.foldername(name))[1]
      AND p.owner_id = auth.uid()
  )
);
CREATE POLICY "project_files_delete_own"
ON storage.objects FOR DELETE TO authenticated
USING (
  bucket_id = 'project-files'
  AND EXISTS (
    SELECT 1 FROM public.projects p
    WHERE p.id::text = (storage.foldername(name))[1]
      AND p.owner_id = auth.uid()
  )
);
