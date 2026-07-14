
-- =========================================================
-- WAVE 1: Tool Management Platform | Core schema extensions
-- =========================================================

-- 1) Extend public.tools with lifecycle + visibility + branding + metadata
ALTER TABLE public.tools
  ADD COLUMN IF NOT EXISTS lifecycle_state text NOT NULL DEFAULT 'public',
  ADD COLUMN IF NOT EXISTS visibility text NOT NULL DEFAULT 'public',
  ADD COLUMN IF NOT EXISTS internal_name text,
  ADD COLUMN IF NOT EXISTS display_name text,
  ADD COLUMN IF NOT EXISTS banner_url text,
  ADD COLUMN IF NOT EXISTS logo_url text,
  ADD COLUMN IF NOT EXISTS help_url text,
  ADD COLUMN IF NOT EXISTS docs_url text,
  ADD COLUMN IF NOT EXISTS metadata_jsonb jsonb NOT NULL DEFAULT '{}'::jsonb;

ALTER TABLE public.tools
  DROP CONSTRAINT IF EXISTS tools_lifecycle_state_chk;
ALTER TABLE public.tools
  ADD CONSTRAINT tools_lifecycle_state_chk CHECK (
    lifecycle_state IN ('draft','internal','beta','public','deprecated','archived','disabled','maintenance')
  );

ALTER TABLE public.tools
  DROP CONSTRAINT IF EXISTS tools_visibility_chk;
ALTER TABLE public.tools
  ADD CONSTRAINT tools_visibility_chk CHECK (
    visibility IN ('public','private','organization','team','internal','hidden','experimental','invite_only')
  );

CREATE INDEX IF NOT EXISTS tools_lifecycle_state_idx ON public.tools(lifecycle_state);
CREATE INDEX IF NOT EXISTS tools_visibility_idx ON public.tools(visibility);

-- 2) tool_lifecycle_events
CREATE TABLE IF NOT EXISTS public.tool_lifecycle_events (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  tool_id uuid NOT NULL REFERENCES public.tools(id) ON DELETE CASCADE,
  from_state text,
  to_state text NOT NULL,
  reason text,
  actor_id uuid,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.tool_lifecycle_events TO authenticated;
GRANT ALL ON public.tool_lifecycle_events TO service_role;
ALTER TABLE public.tool_lifecycle_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY "lifecycle_events_admin_read" ON public.tool_lifecycle_events
  FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'moderator'));
CREATE INDEX IF NOT EXISTS tool_lifecycle_events_tool_idx ON public.tool_lifecycle_events(tool_id, created_at DESC);

-- 3) tool_dependencies
CREATE TABLE IF NOT EXISTS public.tool_dependencies (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  tool_id uuid NOT NULL REFERENCES public.tools(id) ON DELETE CASCADE,
  depends_on_tool_id uuid REFERENCES public.tools(id) ON DELETE SET NULL,
  external_name text,
  dependency_kind text NOT NULL DEFAULT 'tool',
  version_constraint text,
  is_required boolean NOT NULL DEFAULT true,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT tool_deps_kind_chk CHECK (dependency_kind IN ('tool','api','ai','storage','external','module')),
  CONSTRAINT tool_deps_target_chk CHECK (
    (depends_on_tool_id IS NOT NULL AND external_name IS NULL)
    OR (depends_on_tool_id IS NULL AND external_name IS NOT NULL)
  ),
  CONSTRAINT tool_deps_no_self CHECK (depends_on_tool_id IS NULL OR depends_on_tool_id <> tool_id)
);
GRANT SELECT ON public.tool_dependencies TO anon, authenticated;
GRANT ALL ON public.tool_dependencies TO service_role;
ALTER TABLE public.tool_dependencies ENABLE ROW LEVEL SECURITY;
CREATE POLICY "tool_deps_public_read" ON public.tool_dependencies FOR SELECT USING (true);
CREATE POLICY "tool_deps_admin_write" ON public.tool_dependencies
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'moderator'))
  WITH CHECK (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'moderator'));
CREATE INDEX IF NOT EXISTS tool_deps_tool_idx ON public.tool_dependencies(tool_id);
CREATE INDEX IF NOT EXISTS tool_deps_target_idx ON public.tool_dependencies(depends_on_tool_id);

-- 4) tool_feature_flags
CREATE TABLE IF NOT EXISTS public.tool_feature_flags (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  tool_id uuid NOT NULL REFERENCES public.tools(id) ON DELETE CASCADE,
  feature_flag_id uuid NOT NULL REFERENCES public.feature_flags(id) ON DELETE CASCADE,
  scope text NOT NULL DEFAULT 'global',
  scope_ref uuid,
  rollout_percentage integer NOT NULL DEFAULT 100,
  is_enabled boolean NOT NULL DEFAULT true,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT tool_flag_scope_chk CHECK (scope IN ('global','tenant','organization','team','user')),
  CONSTRAINT tool_flag_pct_chk CHECK (rollout_percentage BETWEEN 0 AND 100),
  UNIQUE (tool_id, feature_flag_id, scope, scope_ref)
);
GRANT SELECT ON public.tool_feature_flags TO authenticated;
GRANT ALL ON public.tool_feature_flags TO service_role;
ALTER TABLE public.tool_feature_flags ENABLE ROW LEVEL SECURITY;
CREATE POLICY "tool_flags_read_auth" ON public.tool_feature_flags FOR SELECT TO authenticated USING (true);
CREATE POLICY "tool_flags_admin_write" ON public.tool_feature_flags
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(),'admin'))
  WITH CHECK (public.has_role(auth.uid(),'admin'));
CREATE INDEX IF NOT EXISTS tool_flags_tool_idx ON public.tool_feature_flags(tool_id);
CREATE INDEX IF NOT EXISTS tool_flags_flag_idx ON public.tool_feature_flags(feature_flag_id);

-- 5) tool_pricing_rules
CREATE TABLE IF NOT EXISTS public.tool_pricing_rules (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  tool_id uuid NOT NULL REFERENCES public.tools(id) ON DELETE CASCADE,
  plan_id uuid REFERENCES public.plans(id) ON DELETE CASCADE,
  pricing_model text NOT NULL DEFAULT 'free',
  quota_per_day integer,
  quota_per_month integer,
  hard_limit integer,
  credits_per_run integer NOT NULL DEFAULT 0,
  overage_price_cents integer,
  currency text NOT NULL DEFAULT 'USD',
  trial_days integer,
  is_active boolean NOT NULL DEFAULT true,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT tool_pricing_model_chk CHECK (
    pricing_model IN ('free','freemium','premium','enterprise','usage','credit','subscription','trial','promo')
  ),
  UNIQUE (tool_id, plan_id, pricing_model)
);
GRANT SELECT ON public.tool_pricing_rules TO anon, authenticated;
GRANT ALL ON public.tool_pricing_rules TO service_role;
ALTER TABLE public.tool_pricing_rules ENABLE ROW LEVEL SECURITY;
CREATE POLICY "tool_pricing_public_read" ON public.tool_pricing_rules FOR SELECT USING (is_active);
CREATE POLICY "tool_pricing_admin_write" ON public.tool_pricing_rules
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(),'admin'))
  WITH CHECK (public.has_role(auth.uid(),'admin'));
CREATE INDEX IF NOT EXISTS tool_pricing_tool_idx ON public.tool_pricing_rules(tool_id);
CREATE INDEX IF NOT EXISTS tool_pricing_plan_idx ON public.tool_pricing_rules(plan_id);

-- 6) tool_ai_configs
CREATE TABLE IF NOT EXISTS public.tool_ai_configs (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  tool_id uuid NOT NULL REFERENCES public.tools(id) ON DELETE CASCADE,
  provider text NOT NULL DEFAULT 'lovable',
  model_id uuid REFERENCES public.ai_models(id) ON DELETE SET NULL,
  prompt_id uuid REFERENCES public.ai_prompts(id) ON DELETE SET NULL,
  prompt_version_id uuid REFERENCES public.ai_prompt_versions(id) ON DELETE SET NULL,
  credits_per_run integer NOT NULL DEFAULT 1,
  max_tokens integer,
  temperature numeric,
  moderation_enabled boolean NOT NULL DEFAULT true,
  routing jsonb NOT NULL DEFAULT '{}'::jsonb,
  safety jsonb NOT NULL DEFAULT '{}'::jsonb,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tool_id, provider)
);
GRANT SELECT ON public.tool_ai_configs TO authenticated;
GRANT ALL ON public.tool_ai_configs TO service_role;
ALTER TABLE public.tool_ai_configs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "tool_ai_read_auth" ON public.tool_ai_configs FOR SELECT TO authenticated USING (true);
CREATE POLICY "tool_ai_admin_write" ON public.tool_ai_configs
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(),'admin'))
  WITH CHECK (public.has_role(auth.uid(),'admin'));
CREATE INDEX IF NOT EXISTS tool_ai_tool_idx ON public.tool_ai_configs(tool_id);

-- 7) tool_api_endpoints
CREATE TABLE IF NOT EXISTS public.tool_api_endpoints (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  tool_id uuid NOT NULL REFERENCES public.tools(id) ON DELETE CASCADE,
  method text NOT NULL,
  path text NOT NULL,
  version text NOT NULL DEFAULT 'v1',
  visibility text NOT NULL DEFAULT 'public',
  auth_required boolean NOT NULL DEFAULT true,
  scopes text[] NOT NULL DEFAULT '{}'::text[],
  rate_limit_per_minute integer,
  description text,
  request_schema jsonb NOT NULL DEFAULT '{}'::jsonb,
  response_schema jsonb NOT NULL DEFAULT '{}'::jsonb,
  is_deprecated boolean NOT NULL DEFAULT false,
  deprecated_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT tool_api_method_chk CHECK (method IN ('GET','POST','PUT','PATCH','DELETE','OPTIONS','HEAD')),
  CONSTRAINT tool_api_visibility_chk CHECK (visibility IN ('public','internal','private')),
  UNIQUE (tool_id, method, path, version)
);
GRANT SELECT ON public.tool_api_endpoints TO anon, authenticated;
GRANT ALL ON public.tool_api_endpoints TO service_role;
ALTER TABLE public.tool_api_endpoints ENABLE ROW LEVEL SECURITY;
CREATE POLICY "tool_api_public_read" ON public.tool_api_endpoints
  FOR SELECT USING (visibility = 'public');
CREATE POLICY "tool_api_admin_all" ON public.tool_api_endpoints
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'moderator'))
  WITH CHECK (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'moderator'));
CREATE INDEX IF NOT EXISTS tool_api_tool_idx ON public.tool_api_endpoints(tool_id);

-- 8) tool_health_checks
CREATE TABLE IF NOT EXISTS public.tool_health_checks (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  tool_id uuid NOT NULL REFERENCES public.tools(id) ON DELETE CASCADE UNIQUE,
  status text NOT NULL DEFAULT 'unknown',
  last_checked_at timestamptz,
  latency_ms integer,
  error_rate numeric NOT NULL DEFAULT 0,
  consecutive_failures integer NOT NULL DEFAULT 0,
  details jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT tool_health_status_chk CHECK (status IN ('unknown','healthy','degraded','unhealthy','maintenance'))
);
GRANT SELECT ON public.tool_health_checks TO anon, authenticated;
GRANT ALL ON public.tool_health_checks TO service_role;
ALTER TABLE public.tool_health_checks ENABLE ROW LEVEL SECURITY;
CREATE POLICY "tool_health_public_read" ON public.tool_health_checks FOR SELECT USING (true);
CREATE POLICY "tool_health_admin_write" ON public.tool_health_checks
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(),'admin'))
  WITH CHECK (public.has_role(auth.uid(),'admin'));

-- 9) tool_execution_metrics_daily
CREATE TABLE IF NOT EXISTS public.tool_execution_metrics_daily (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  tool_id uuid NOT NULL REFERENCES public.tools(id) ON DELETE CASCADE,
  day date NOT NULL,
  executions integer NOT NULL DEFAULT 0,
  successes integer NOT NULL DEFAULT 0,
  failures integer NOT NULL DEFAULT 0,
  p50_latency_ms integer,
  p95_latency_ms integer,
  p99_latency_ms integer,
  ai_tokens_in bigint NOT NULL DEFAULT 0,
  ai_tokens_out bigint NOT NULL DEFAULT 0,
  credits_consumed bigint NOT NULL DEFAULT 0,
  revenue_cents bigint NOT NULL DEFAULT 0,
  unique_users integer NOT NULL DEFAULT 0,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tool_id, day)
);
GRANT SELECT ON public.tool_execution_metrics_daily TO authenticated;
GRANT ALL ON public.tool_execution_metrics_daily TO service_role;
ALTER TABLE public.tool_execution_metrics_daily ENABLE ROW LEVEL SECURITY;
CREATE POLICY "tool_metrics_admin_read" ON public.tool_execution_metrics_daily
  FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'moderator'));
CREATE INDEX IF NOT EXISTS tool_metrics_tool_day_idx ON public.tool_execution_metrics_daily(tool_id, day DESC);

-- 10) Lifecycle transition trigger | audit + outbox
CREATE OR REPLACE FUNCTION public.tools_lifecycle_audit()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF (TG_OP = 'UPDATE' AND NEW.lifecycle_state IS DISTINCT FROM OLD.lifecycle_state) THEN
    INSERT INTO public.tool_lifecycle_events (tool_id, from_state, to_state, actor_id, metadata)
    VALUES (NEW.id, OLD.lifecycle_state, NEW.lifecycle_state, auth.uid(), jsonb_build_object('slug', NEW.slug));

    PERFORM public.enqueue_outbox(
      'tools.lifecycle.transitioned',
      jsonb_build_object(
        'tool_id', NEW.id,
        'slug', NEW.slug,
        'from', OLD.lifecycle_state,
        'to', NEW.lifecycle_state,
        'actor_id', auth.uid()
      ),
      'tools',
      NEW.id::text
    );
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_tools_lifecycle_audit ON public.tools;
CREATE TRIGGER trg_tools_lifecycle_audit
  AFTER UPDATE ON public.tools
  FOR EACH ROW
  EXECUTE FUNCTION public.tools_lifecycle_audit();

-- 11) updated_at triggers on new tables
CREATE OR REPLACE FUNCTION public.tool_platform_touch_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql SET search_path = public AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END; $$;

DROP TRIGGER IF EXISTS trg_tool_deps_touch ON public.tool_dependencies;
CREATE TRIGGER trg_tool_deps_touch BEFORE UPDATE ON public.tool_dependencies
  FOR EACH ROW EXECUTE FUNCTION public.tool_platform_touch_updated_at();

DROP TRIGGER IF EXISTS trg_tool_flags_touch ON public.tool_feature_flags;
CREATE TRIGGER trg_tool_flags_touch BEFORE UPDATE ON public.tool_feature_flags
  FOR EACH ROW EXECUTE FUNCTION public.tool_platform_touch_updated_at();

DROP TRIGGER IF EXISTS trg_tool_pricing_touch ON public.tool_pricing_rules;
CREATE TRIGGER trg_tool_pricing_touch BEFORE UPDATE ON public.tool_pricing_rules
  FOR EACH ROW EXECUTE FUNCTION public.tool_platform_touch_updated_at();

DROP TRIGGER IF EXISTS trg_tool_ai_touch ON public.tool_ai_configs;
CREATE TRIGGER trg_tool_ai_touch BEFORE UPDATE ON public.tool_ai_configs
  FOR EACH ROW EXECUTE FUNCTION public.tool_platform_touch_updated_at();

DROP TRIGGER IF EXISTS trg_tool_api_touch ON public.tool_api_endpoints;
CREATE TRIGGER trg_tool_api_touch BEFORE UPDATE ON public.tool_api_endpoints
  FOR EACH ROW EXECUTE FUNCTION public.tool_platform_touch_updated_at();

DROP TRIGGER IF EXISTS trg_tool_health_touch ON public.tool_health_checks;
CREATE TRIGGER trg_tool_health_touch BEFORE UPDATE ON public.tool_health_checks
  FOR EACH ROW EXECUTE FUNCTION public.tool_platform_touch_updated_at();

DROP TRIGGER IF EXISTS trg_tool_metrics_touch ON public.tool_execution_metrics_daily;
CREATE TRIGGER trg_tool_metrics_touch BEFORE UPDATE ON public.tool_execution_metrics_daily
  FOR EACH ROW EXECUTE FUNCTION public.tool_platform_touch_updated_at();

-- 12) Backfill lifecycle_state from existing status
UPDATE public.tools SET lifecycle_state = 'public' WHERE lifecycle_state IS NULL OR lifecycle_state = '';
