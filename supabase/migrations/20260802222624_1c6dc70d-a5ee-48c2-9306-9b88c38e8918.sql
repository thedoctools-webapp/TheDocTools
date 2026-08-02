-- ============ Event / property registry ============
CREATE TABLE public.track_event_defs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  version integer NOT NULL DEFAULT 1,
  description text,
  category text NOT NULL DEFAULT 'product',
  event_type text NOT NULL DEFAULT 'product',
  json_schema jsonb NOT NULL DEFAULT '{"type":"object"}'::jsonb,
  required_properties text[] NOT NULL DEFAULT ARRAY[]::text[],
  optional_properties text[] NOT NULL DEFAULT ARRAY[]::text[],
  owner text,
  source text,
  data_classification text NOT NULL DEFAULT 'internal',
  retention_days integer NOT NULL DEFAULT 400,
  status text NOT NULL DEFAULT 'draft',
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (name, version),
  CONSTRAINT track_event_defs_status_chk CHECK (status IN ('draft','active','deprecated','archived')),
  CONSTRAINT track_event_defs_type_chk CHECK (event_type IN ('product','user','business','system','security','ai','billing','tool','file','api','marketing')),
  CONSTRAINT track_event_defs_class_chk CHECK (data_classification IN ('public','internal','confidential','restricted')),
  CONSTRAINT track_event_defs_name_chk CHECK (name ~ '^[a-z][a-z0-9_]*(\.[a-z][a-z0-9_]*)*$')
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.track_event_defs TO authenticated;
GRANT SELECT ON public.track_event_defs TO anon;
GRANT ALL ON public.track_event_defs TO service_role;
ALTER TABLE public.track_event_defs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "event defs readable" ON public.track_event_defs FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "admins manage event defs" ON public.track_event_defs FOR ALL TO authenticated
  USING (public.has_role(auth.uid(),'admin')) WITH CHECK (public.has_role(auth.uid(),'admin'));

CREATE TABLE public.track_property_defs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE,
  description text,
  data_type text NOT NULL DEFAULT 'string',
  enum_values text[] NOT NULL DEFAULT ARRAY[]::text[],
  owner text,
  data_classification text NOT NULL DEFAULT 'internal',
  is_pii boolean NOT NULL DEFAULT false,
  deprecated_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT track_property_defs_type_chk CHECK (data_type IN ('string','number','integer','boolean','date','array','object','enum'))
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.track_property_defs TO authenticated;
GRANT SELECT ON public.track_property_defs TO anon;
GRANT ALL ON public.track_property_defs TO service_role;
ALTER TABLE public.track_property_defs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "property defs readable" ON public.track_property_defs FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "admins manage property defs" ON public.track_property_defs FOR ALL TO authenticated
  USING (public.has_role(auth.uid(),'admin')) WITH CHECK (public.has_role(auth.uid(),'admin'));

-- ============ Raw events ============
CREATE TABLE public.track_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id text NOT NULL,
  name text NOT NULL,
  event_type text NOT NULL DEFAULT 'product',
  schema_version integer NOT NULL DEFAULT 1,
  tenant_id uuid,
  org_id uuid,
  user_id uuid,
  anonymous_id text,
  session_id text,
  request_id text,
  trace_id text,
  source text NOT NULL DEFAULT 'web',
  platform text,
  sdk_version text,
  properties jsonb NOT NULL DEFAULT '{}'::jsonb,
  context jsonb NOT NULL DEFAULT '{}'::jsonb,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  sequence_number bigint,
  occurred_at timestamptz NOT NULL DEFAULT now(),
  received_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  dedup_key text NOT NULL,
  CONSTRAINT track_events_dedup_uidx UNIQUE (dedup_key)
);
CREATE INDEX idx_track_events_name_time ON public.track_events (name, occurred_at DESC);
CREATE INDEX idx_track_events_tenant_time ON public.track_events (tenant_id, occurred_at DESC);
CREATE INDEX idx_track_events_user_time ON public.track_events (user_id, occurred_at DESC) WHERE user_id IS NOT NULL;
CREATE INDEX idx_track_events_session ON public.track_events (session_id, occurred_at);
CREATE INDEX idx_track_events_props ON public.track_events USING gin (properties);
GRANT SELECT ON public.track_events TO authenticated;
GRANT ALL ON public.track_events TO service_role;
ALTER TABLE public.track_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY "admins read events" ON public.track_events FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(),'admin'));

CREATE TABLE public.track_event_dlq (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_name text,
  reason text NOT NULL,
  errors jsonb NOT NULL DEFAULT '[]'::jsonb,
  payload jsonb NOT NULL,
  tenant_id uuid,
  replayed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_track_dlq_created ON public.track_event_dlq (created_at DESC);
GRANT SELECT, UPDATE ON public.track_event_dlq TO authenticated;
GRANT ALL ON public.track_event_dlq TO service_role;
ALTER TABLE public.track_event_dlq ENABLE ROW LEVEL SECURITY;
CREATE POLICY "admins read dlq" ON public.track_event_dlq FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(),'admin'));

-- ============ Sessions ============
CREATE TABLE public.track_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id text NOT NULL UNIQUE,
  tenant_id uuid,
  org_id uuid,
  user_id uuid,
  anonymous_id text,
  started_at timestamptz NOT NULL DEFAULT now(),
  last_event_at timestamptz NOT NULL DEFAULT now(),
  ended_at timestamptz,
  duration_seconds integer,
  entry_path text,
  exit_path text,
  device text,
  browser text,
  os text,
  country text,
  referrer text,
  campaign jsonb NOT NULL DEFAULT '{}'::jsonb,
  event_count integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_track_sessions_user ON public.track_sessions (user_id, started_at DESC);
CREATE INDEX idx_track_sessions_tenant ON public.track_sessions (tenant_id, started_at DESC);
GRANT SELECT ON public.track_sessions TO authenticated;
GRANT ALL ON public.track_sessions TO service_role;
ALTER TABLE public.track_sessions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "admins read sessions" ON public.track_sessions FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(),'admin'));
CREATE POLICY "users read own sessions" ON public.track_sessions FOR SELECT TO authenticated
  USING (user_id = auth.uid());

-- ============ Identity graph ============
CREATE TABLE public.track_identities (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  anonymous_id text NOT NULL,
  user_id uuid,
  org_id uuid,
  tenant_id uuid,
  merged_from text,
  method text NOT NULL DEFAULT 'identify',
  first_seen_at timestamptz NOT NULL DEFAULT now(),
  linked_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (anonymous_id, user_id)
);
CREATE INDEX idx_track_identities_user ON public.track_identities (user_id);
GRANT SELECT ON public.track_identities TO authenticated;
GRANT ALL ON public.track_identities TO service_role;
ALTER TABLE public.track_identities ENABLE ROW LEVEL SECURITY;
CREATE POLICY "admins read identities" ON public.track_identities FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(),'admin'));
CREATE POLICY "users read own identity links" ON public.track_identities FOR SELECT TO authenticated
  USING (user_id = auth.uid());

-- ============ Goals + conversions ============
CREATE TABLE public.track_goals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  key text NOT NULL UNIQUE,
  name text NOT NULL,
  description text,
  goal_type text NOT NULL DEFAULT 'custom',
  trigger_event text NOT NULL,
  conditions jsonb NOT NULL DEFAULT '{}'::jsonb,
  conversion_window_hours integer NOT NULL DEFAULT 168,
  value_property text,
  currency text NOT NULL DEFAULT 'USD',
  scope text NOT NULL DEFAULT 'global',
  owner text,
  status text NOT NULL DEFAULT 'active',
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT track_goals_type_chk CHECK (goal_type IN ('signup','activation','tool_usage','revenue','subscription','engagement','custom')),
  CONSTRAINT track_goals_status_chk CHECK (status IN ('draft','active','paused','archived'))
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.track_goals TO authenticated;
GRANT SELECT ON public.track_goals TO anon;
GRANT ALL ON public.track_goals TO service_role;
ALTER TABLE public.track_goals ENABLE ROW LEVEL SECURITY;
CREATE POLICY "goals readable" ON public.track_goals FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "admins manage goals" ON public.track_goals FOR ALL TO authenticated
  USING (public.has_role(auth.uid(),'admin')) WITH CHECK (public.has_role(auth.uid(),'admin'));

CREATE TABLE public.track_conversions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  goal_id uuid NOT NULL REFERENCES public.track_goals(id) ON DELETE CASCADE,
  event_row_id uuid REFERENCES public.track_events(id) ON DELETE SET NULL,
  tenant_id uuid,
  org_id uuid,
  user_id uuid,
  anonymous_id text,
  session_id text,
  conversion_type text NOT NULL DEFAULT 'goal',
  value_amount numeric(14,2),
  currency text NOT NULL DEFAULT 'USD',
  first_touch jsonb NOT NULL DEFAULT '{}'::jsonb,
  last_touch jsonb NOT NULL DEFAULT '{}'::jsonb,
  experiment_key text,
  variant text,
  converted_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  dedup_key text NOT NULL,
  CONSTRAINT track_conversions_dedup_uidx UNIQUE (dedup_key)
);
CREATE INDEX idx_track_conversions_goal_time ON public.track_conversions (goal_id, converted_at DESC);
CREATE INDEX idx_track_conversions_exp ON public.track_conversions (experiment_key, variant) WHERE experiment_key IS NOT NULL;
GRANT SELECT ON public.track_conversions TO authenticated;
GRANT ALL ON public.track_conversions TO service_role;
ALTER TABLE public.track_conversions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "admins read conversions" ON public.track_conversions FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(),'admin'));

-- ============ Metric registry ============
CREATE TABLE public.track_metric_defs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  key text NOT NULL UNIQUE,
  name text NOT NULL,
  description text,
  aggregation text NOT NULL DEFAULT 'count',
  source_event text,
  value_property text,
  numerator_event text,
  denominator_event text,
  percentile numeric(5,4),
  dimensions text[] NOT NULL DEFAULT ARRAY[]::text[],
  formula text,
  data_type text NOT NULL DEFAULT 'number',
  owner text,
  version integer NOT NULL DEFAULT 1,
  status text NOT NULL DEFAULT 'active',
  retention_days integer NOT NULL DEFAULT 1825,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT track_metric_defs_agg_chk CHECK (aggregation IN ('count','sum','avg','median','percentile','unique_users','unique_orgs','conversion_rate','ratio','derived')),
  CONSTRAINT track_metric_defs_status_chk CHECK (status IN ('draft','active','deprecated','archived'))
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.track_metric_defs TO authenticated;
GRANT SELECT ON public.track_metric_defs TO anon;
GRANT ALL ON public.track_metric_defs TO service_role;
ALTER TABLE public.track_metric_defs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "metric defs readable" ON public.track_metric_defs FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "admins manage metric defs" ON public.track_metric_defs FOR ALL TO authenticated
  USING (public.has_role(auth.uid(),'admin')) WITH CHECK (public.has_role(auth.uid(),'admin'));

-- ============ updated_at triggers ============
CREATE OR REPLACE FUNCTION public.track_touch_updated_at()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END; $$;

CREATE TRIGGER trg_track_event_defs_touch BEFORE UPDATE ON public.track_event_defs
  FOR EACH ROW EXECUTE FUNCTION public.track_touch_updated_at();
CREATE TRIGGER trg_track_property_defs_touch BEFORE UPDATE ON public.track_property_defs
  FOR EACH ROW EXECUTE FUNCTION public.track_touch_updated_at();
CREATE TRIGGER trg_track_sessions_touch BEFORE UPDATE ON public.track_sessions
  FOR EACH ROW EXECUTE FUNCTION public.track_touch_updated_at();
CREATE TRIGGER trg_track_goals_touch BEFORE UPDATE ON public.track_goals
  FOR EACH ROW EXECUTE FUNCTION public.track_touch_updated_at();
CREATE TRIGGER trg_track_metric_defs_touch BEFORE UPDATE ON public.track_metric_defs
  FOR EACH ROW EXECUTE FUNCTION public.track_touch_updated_at();

-- ============ Sessionization + retention helpers ============
CREATE OR REPLACE FUNCTION public.track_close_stale_sessions(p_timeout_minutes integer DEFAULT 30)
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE n integer;
BEGIN
  UPDATE public.track_sessions
     SET ended_at = last_event_at,
         duration_seconds = GREATEST(0, EXTRACT(EPOCH FROM (last_event_at - started_at))::int)
   WHERE ended_at IS NULL
     AND last_event_at < now() - make_interval(mins => p_timeout_minutes);
  GET DIAGNOSTICS n = ROW_COUNT;
  RETURN n;
END; $$;
REVOKE ALL ON FUNCTION public.track_close_stale_sessions(integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.track_close_stale_sessions(integer) TO service_role;

CREATE OR REPLACE FUNCTION public.track_apply_retention()
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE n integer := 0; r record; d integer;
BEGIN
  FOR r IN SELECT name, max(retention_days) AS days FROM public.track_event_defs GROUP BY name LOOP
    DELETE FROM public.track_events
     WHERE name = r.name AND occurred_at < now() - make_interval(days => r.days);
    GET DIAGNOSTICS d = ROW_COUNT; n := n + d;
  END LOOP;
  DELETE FROM public.track_event_dlq WHERE created_at < now() - interval '30 days';
  RETURN n;
END; $$;
REVOKE ALL ON FUNCTION public.track_apply_retention() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.track_apply_retention() TO service_role;

-- ============ Experiment statistics ============
CREATE OR REPLACE FUNCTION public.track_experiment_stats(p_experiment_key text)
RETURNS TABLE (
  variant text,
  exposures bigint,
  conversions bigint,
  conversion_rate numeric,
  lift numeric,
  std_error numeric,
  z_score numeric,
  significant boolean
)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE base_rate numeric; base_n bigint; base_se numeric;
BEGIN
  IF NOT public.has_role(auth.uid(),'admin') THEN
    RAISE EXCEPTION 'forbidden';
  END IF;

  CREATE TEMP TABLE _agg ON COMMIT DROP AS
  SELECT e.properties->>'variant' AS v,
         count(DISTINCT coalesce(e.user_id::text, e.anonymous_id, e.session_id)) AS exposures
    FROM public.track_events e
   WHERE e.name = 'experiment.exposure'
     AND e.properties->>'experiment_key' = p_experiment_key
   GROUP BY 1;

  CREATE TEMP TABLE _conv ON COMMIT DROP AS
  SELECT c.variant AS v, count(*) AS conversions
    FROM public.track_conversions c
   WHERE c.experiment_key = p_experiment_key
   GROUP BY 1;

  SELECT CASE WHEN a.exposures > 0 THEN coalesce(c.conversions,0)::numeric / a.exposures ELSE 0 END,
         a.exposures
    INTO base_rate, base_n
    FROM _agg a LEFT JOIN _conv c ON c.v = a.v
   WHERE a.v = 'control';

  base_rate := coalesce(base_rate, 0);
  base_n := coalesce(base_n, 0);
  base_se := CASE WHEN base_n > 0 THEN base_rate * (1 - base_rate) / base_n ELSE 0 END;

  RETURN QUERY
  SELECT a.v,
         a.exposures,
         coalesce(c.conversions, 0)::bigint,
         round(CASE WHEN a.exposures > 0 THEN coalesce(c.conversions,0)::numeric / a.exposures ELSE 0 END, 6),
         CASE WHEN base_rate > 0 AND a.exposures > 0
              THEN round(((coalesce(c.conversions,0)::numeric / a.exposures) - base_rate) / base_rate, 6)
              ELSE NULL END,
         round(se.val, 6),
         CASE WHEN se.val > 0
              THEN round(((coalesce(c.conversions,0)::numeric / a.exposures) - base_rate) / se.val, 4)
              ELSE NULL END,
         CASE WHEN se.val > 0 AND a.exposures >= 100 AND base_n >= 100
              THEN abs(((coalesce(c.conversions,0)::numeric / a.exposures) - base_rate) / se.val) > 1.96
              ELSE false END
    FROM _agg a
    LEFT JOIN _conv c ON c.v = a.v
    CROSS JOIN LATERAL (
      SELECT sqrt(GREATEST(0,
        base_se + CASE WHEN a.exposures > 0
          THEN (coalesce(c.conversions,0)::numeric / a.exposures) * (1 - coalesce(c.conversions,0)::numeric / a.exposures) / a.exposures
          ELSE 0 END))::numeric AS val
    ) se
   ORDER BY a.v;
END; $$;
REVOKE ALL ON FUNCTION public.track_experiment_stats(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.track_experiment_stats(text) TO authenticated, service_role;