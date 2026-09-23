-- Phase 1/5/6/7/9 | Core tables for role dashboards. No user file content is
-- stored anywhere here: identity, catalogue content, metadata and counters only.

-- profiles: plan + lifecycle metadata
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS plan_id UUID REFERENCES public.plans(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS last_login_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS suspended_at TIMESTAMPTZ;

-- ---------------------------------------------------------------- tool_content
CREATE TABLE IF NOT EXISTS public.tool_content (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tool_id UUID NOT NULL REFERENCES public.tools(id) ON DELETE CASCADE,
  locale TEXT NOT NULL DEFAULT 'en',
  description TEXT,
  how_to_steps JSONB NOT NULL DEFAULT '[]'::jsonb,
  faq_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  seo_title TEXT,
  seo_meta TEXT,
  schema_markup JSONB,
  status TEXT NOT NULL DEFAULT 'draft',
  updated_by UUID,
  published_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (tool_id, locale)
);
CREATE INDEX IF NOT EXISTS tool_content_status_idx ON public.tool_content(status);
GRANT SELECT ON public.tool_content TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.tool_content TO authenticated;
GRANT ALL ON public.tool_content TO service_role;
ALTER TABLE public.tool_content ENABLE ROW LEVEL SECURITY;
CREATE POLICY "tool_content public read published" ON public.tool_content
  FOR SELECT USING (status = 'published' OR public.has_permission(auth.uid(), 'content.edit'));
CREATE POLICY "tool_content editors write" ON public.tool_content
  FOR INSERT TO authenticated WITH CHECK (public.has_permission(auth.uid(), 'content.edit'));
CREATE POLICY "tool_content editors update" ON public.tool_content
  FOR UPDATE TO authenticated
  USING (public.has_permission(auth.uid(), 'content.edit') OR public.has_permission(auth.uid(), 'seo.manage'))
  WITH CHECK (public.has_permission(auth.uid(), 'content.edit') OR public.has_permission(auth.uid(), 'seo.manage'));
CREATE POLICY "tool_content admin delete" ON public.tool_content
  FOR DELETE TO authenticated USING (public.has_permission(auth.uid(), 'content.publish'));

-- revisions (improvement 2: diff + rollback)
CREATE TABLE IF NOT EXISTS public.tool_content_revisions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tool_content_id UUID NOT NULL REFERENCES public.tool_content(id) ON DELETE CASCADE,
  revision_no INTEGER NOT NULL,
  snapshot JSONB NOT NULL,
  author_id UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (tool_content_id, revision_no)
);
GRANT SELECT, INSERT ON public.tool_content_revisions TO authenticated;
GRANT ALL ON public.tool_content_revisions TO service_role;
ALTER TABLE public.tool_content_revisions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "tool_content_revisions editors read" ON public.tool_content_revisions
  FOR SELECT TO authenticated USING (public.has_permission(auth.uid(), 'content.edit'));
CREATE POLICY "tool_content_revisions editors insert" ON public.tool_content_revisions
  FOR INSERT TO authenticated WITH CHECK (public.has_permission(auth.uid(), 'content.edit'));

-- ------------------------------------------------------------ tool_usage_stats
CREATE TABLE IF NOT EXISTS public.tool_usage_stats (
  tool_slug TEXT NOT NULL,
  day DATE NOT NULL DEFAULT CURRENT_DATE,
  run_count BIGINT NOT NULL DEFAULT 0,
  unique_users INTEGER NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (tool_slug, day)
);
GRANT SELECT ON public.tool_usage_stats TO anon, authenticated;
GRANT ALL ON public.tool_usage_stats TO service_role;
ALTER TABLE public.tool_usage_stats ENABLE ROW LEVEL SECURITY;
CREATE POLICY "tool_usage_stats public read" ON public.tool_usage_stats FOR SELECT USING (true);

-- batched, anonymous counter (improvement 4)
CREATE OR REPLACE FUNCTION public.increment_tool_usage(_tool_slug TEXT)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  INSERT INTO public.tool_usage_stats (tool_slug, day, run_count)
  VALUES (_tool_slug, CURRENT_DATE, 1)
  ON CONFLICT (tool_slug, day)
  DO UPDATE SET run_count = public.tool_usage_stats.run_count + 1, updated_at = now();
END;
$$;
GRANT EXECUTE ON FUNCTION public.increment_tool_usage(TEXT) TO anon, authenticated;

-- ------------------------------------------------------------------- personas
CREATE TABLE IF NOT EXISTS public.personas (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  description TEXT,
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT ON public.personas TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.personas TO authenticated;
GRANT ALL ON public.personas TO service_role;
ALTER TABLE public.personas ENABLE ROW LEVEL SECURITY;
CREATE POLICY "personas public read" ON public.personas FOR SELECT USING (true);
CREATE POLICY "personas editors write" ON public.personas FOR ALL TO authenticated
  USING (public.has_permission(auth.uid(), 'content.edit'))
  WITH CHECK (public.has_permission(auth.uid(), 'content.edit'));

CREATE TABLE IF NOT EXISTS public.persona_tools (
  persona_id UUID NOT NULL REFERENCES public.personas(id) ON DELETE CASCADE,
  tool_slug TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (persona_id, tool_slug)
);
GRANT SELECT ON public.persona_tools TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.persona_tools TO authenticated;
GRANT ALL ON public.persona_tools TO service_role;
ALTER TABLE public.persona_tools ENABLE ROW LEVEL SECURITY;
CREATE POLICY "persona_tools public read" ON public.persona_tools FOR SELECT USING (true);
CREATE POLICY "persona_tools editors write" ON public.persona_tools FOR ALL TO authenticated
  USING (public.has_permission(auth.uid(), 'content.edit'))
  WITH CHECK (public.has_permission(auth.uid(), 'content.edit'));

-- ------------------------------------------------------------ recent_activity
CREATE TABLE IF NOT EXISTS public.recent_activity (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL,
  tool_slug TEXT NOT NULL,
  used_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS recent_activity_user_idx ON public.recent_activity(user_id, used_at DESC);
GRANT SELECT, INSERT, DELETE ON public.recent_activity TO authenticated;
GRANT ALL ON public.recent_activity TO service_role;
ALTER TABLE public.recent_activity ENABLE ROW LEVEL SECURITY;
CREATE POLICY "recent_activity own" ON public.recent_activity FOR ALL TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- ----------------------------------------------------------- canvas_sessions
CREATE TABLE IF NOT EXISTS public.canvas_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL,
  name TEXT NOT NULL DEFAULT 'Untitled session',
  tabs_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS canvas_sessions_user_idx ON public.canvas_sessions(user_id, updated_at DESC);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.canvas_sessions TO authenticated;
GRANT ALL ON public.canvas_sessions TO service_role;
ALTER TABLE public.canvas_sessions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "canvas_sessions own" ON public.canvas_sessions FOR ALL TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
COMMENT ON COLUMN public.canvas_sessions.tabs_json IS
  'Tool/tab layout references only. Never file bytes | files stay on device.';

-- ------------------------------------------------------------------ SEO tables
CREATE TABLE IF NOT EXISTS public.seo_redirects (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  from_path TEXT NOT NULL UNIQUE,
  to_path TEXT NOT NULL,
  status_code INTEGER NOT NULL DEFAULT 301,
  is_active BOOLEAN NOT NULL DEFAULT true,
  note TEXT,
  created_by UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT ON public.seo_redirects TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.seo_redirects TO authenticated;
GRANT ALL ON public.seo_redirects TO service_role;
ALTER TABLE public.seo_redirects ENABLE ROW LEVEL SECURITY;
CREATE POLICY "seo_redirects public read" ON public.seo_redirects FOR SELECT USING (true);
CREATE POLICY "seo_redirects seo write" ON public.seo_redirects FOR ALL TO authenticated
  USING (public.has_permission(auth.uid(), 'seo.manage'))
  WITH CHECK (public.has_permission(auth.uid(), 'seo.manage'));

CREATE TABLE IF NOT EXISTS public.seo_keyword_watchlist (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  keyword TEXT NOT NULL,
  target_path TEXT,
  rank_note TEXT,
  priority TEXT NOT NULL DEFAULT 'normal',
  created_by UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.seo_keyword_watchlist TO authenticated;
GRANT ALL ON public.seo_keyword_watchlist TO service_role;
ALTER TABLE public.seo_keyword_watchlist ENABLE ROW LEVEL SECURITY;
CREATE POLICY "keyword_watchlist seo all" ON public.seo_keyword_watchlist FOR ALL TO authenticated
  USING (public.has_permission(auth.uid(), 'seo.manage'))
  WITH CHECK (public.has_permission(auth.uid(), 'seo.manage'));

CREATE TABLE IF NOT EXISTS public.sitemap_overrides (
  path TEXT PRIMARY KEY,
  is_excluded BOOLEAN NOT NULL DEFAULT false,
  priority NUMERIC(2,1),
  changefreq TEXT,
  updated_by UUID,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT ON public.sitemap_overrides TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.sitemap_overrides TO authenticated;
GRANT ALL ON public.sitemap_overrides TO service_role;
ALTER TABLE public.sitemap_overrides ENABLE ROW LEVEL SECURITY;
CREATE POLICY "sitemap_overrides public read" ON public.sitemap_overrides FOR SELECT USING (true);
CREATE POLICY "sitemap_overrides seo write" ON public.sitemap_overrides FOR ALL TO authenticated
  USING (public.has_permission(auth.uid(), 'seo.manage'))
  WITH CHECK (public.has_permission(auth.uid(), 'seo.manage'));

-- ---------------------------------------------------------------- site_settings
CREATE TABLE IF NOT EXISTS public.site_settings (
  key TEXT PRIMARY KEY,
  value JSONB NOT NULL,
  description TEXT,
  is_public BOOLEAN NOT NULL DEFAULT false,
  updated_by UUID,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT ON public.site_settings TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.site_settings TO authenticated;
GRANT ALL ON public.site_settings TO service_role;
ALTER TABLE public.site_settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "site_settings public read" ON public.site_settings
  FOR SELECT USING (is_public OR public.has_permission(auth.uid(), 'settings.manage'));
CREATE POLICY "site_settings admin write" ON public.site_settings FOR ALL TO authenticated
  USING (public.has_permission(auth.uid(), 'settings.manage'))
  WITH CHECK (public.has_permission(auth.uid(), 'settings.manage'));

-- --------------------------------------------------------------- billing_events
-- Phase 9 | provider-agnostic scaffold. No provider SDK attached yet.
CREATE TABLE IF NOT EXISTS public.billing_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  provider TEXT NOT NULL DEFAULT 'none',
  event_type TEXT NOT NULL,
  external_id TEXT,
  user_id UUID,
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  status TEXT NOT NULL DEFAULT 'received',
  error TEXT,
  processed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (provider, external_id)
);
GRANT SELECT ON public.billing_events TO authenticated;
GRANT ALL ON public.billing_events TO service_role;
ALTER TABLE public.billing_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY "billing_events admin read" ON public.billing_events FOR SELECT TO authenticated
  USING (public.has_permission(auth.uid(), 'billing.manage'));

-- ------------------------------------------------------- audit_logs insert-only
DROP POLICY IF EXISTS "audit_logs insert only" ON public.audit_logs;
CREATE POLICY "audit_logs insert only" ON public.audit_logs
  FOR INSERT TO authenticated WITH CHECK (actor_id = auth.uid());
COMMENT ON TABLE public.audit_logs IS
  'Append-only. No UPDATE or DELETE policy exists for any role, including admin.';

-- --------------------------------------------- default role for new signups
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name, avatar_url)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'full_name', ''),
    COALESCE(NEW.raw_user_meta_data->>'avatar_url', '')
  )
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.user_roles (user_id, role)
  VALUES (NEW.id, 'subscriber_free')
  ON CONFLICT (user_id, role) DO NOTHING;

  RETURN NEW;
END;
$$;

-- ------------------------------------------ admin role change (audited, atomic)
CREATE OR REPLACE FUNCTION public.admin_set_user_role(_user_id UUID, _role public.app_role)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  _before JSONB;
BEGIN
  IF NOT public.has_permission(auth.uid(), 'roles.assign') THEN
    RAISE EXCEPTION 'insufficient_privilege';
  END IF;

  SELECT COALESCE(jsonb_agg(role), '[]'::jsonb) INTO _before
  FROM public.user_roles WHERE user_id = _user_id;

  DELETE FROM public.user_roles WHERE user_id = _user_id;
  INSERT INTO public.user_roles (user_id, role) VALUES (_user_id, _role);

  INSERT INTO public.audit_logs (actor_id, action, entity_type, entity_id, diff)
  VALUES (auth.uid(), 'admin.user.set_role', 'user', _user_id::text,
          jsonb_build_object('before', _before, 'after', to_jsonb(_role::text)));
END;
$$;
REVOKE ALL ON FUNCTION public.admin_set_user_role(UUID, public.app_role) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_set_user_role(UUID, public.app_role) TO authenticated;

CREATE OR REPLACE FUNCTION public.admin_set_user_suspended(_user_id UUID, _suspended BOOLEAN)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF NOT public.has_permission(auth.uid(), 'users.manage') THEN
    RAISE EXCEPTION 'insufficient_privilege';
  END IF;

  UPDATE public.profiles
  SET suspended_at = CASE WHEN _suspended THEN now() ELSE NULL END
  WHERE id = _user_id;

  INSERT INTO public.audit_logs (actor_id, action, entity_type, entity_id, diff)
  VALUES (auth.uid(), CASE WHEN _suspended THEN 'admin.user.suspend' ELSE 'admin.user.unsuspend' END,
          'user', _user_id::text, jsonb_build_object('suspended', _suspended));
END;
$$;
REVOKE ALL ON FUNCTION public.admin_set_user_suspended(UUID, BOOLEAN) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_set_user_suspended(UUID, BOOLEAN) TO authenticated;
