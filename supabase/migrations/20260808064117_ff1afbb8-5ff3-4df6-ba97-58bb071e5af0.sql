
-- =========================================================
-- Enterprise Notification & Communications Platform
-- =========================================================

DO $$ BEGIN
  CREATE TYPE public.notif_channel AS ENUM ('email','sms','push','inapp','slack','discord','webhook');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.notif_status AS ENUM ('queued','processing','sent','delivered','failed','retrying','cancelled','suppressed','bounced','deferred');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.notif_priority AS ENUM ('critical','high','normal','low');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.notif_lifecycle AS ENUM ('draft','published','archived');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.notif_failure_class AS ENUM ('temporary','permanent','provider','rate_limit','validation','suppressed');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE OR REPLACE FUNCTION public.notif_touch_updated_at()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END $$;

-- ---------------------------------------------------------
-- Providers
-- ---------------------------------------------------------
CREATE TABLE public.notif_providers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid,
  slug text NOT NULL,
  display_name text NOT NULL,
  channel public.notif_channel NOT NULL,
  vendor text NOT NULL,
  -- non-secret config only; credentials live in edge function secrets
  config jsonb NOT NULL DEFAULT '{}'::jsonb,
  secret_env_key text,
  priority int NOT NULL DEFAULT 100,
  enabled boolean NOT NULL DEFAULT true,
  is_primary boolean NOT NULL DEFAULT false,
  max_per_minute int NOT NULL DEFAULT 600,
  allowed_countries text[],
  health_state text NOT NULL DEFAULT 'healthy',
  consecutive_failures int NOT NULL DEFAULT 0,
  success_count bigint NOT NULL DEFAULT 0,
  failure_count bigint NOT NULL DEFAULT 0,
  last_success_at timestamptz,
  last_failure_at timestamptz,
  last_error text,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (slug)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.notif_providers TO authenticated;
GRANT ALL ON public.notif_providers TO service_role;
ALTER TABLE public.notif_providers ENABLE ROW LEVEL SECURITY;
CREATE POLICY "notif_providers_admin_all" ON public.notif_providers FOR ALL TO authenticated
  USING (has_role(auth.uid(),'admin')) WITH CHECK (has_role(auth.uid(),'admin'));
CREATE TRIGGER notif_providers_touch BEFORE UPDATE ON public.notif_providers
  FOR EACH ROW EXECUTE FUNCTION public.notif_touch_updated_at();
CREATE INDEX notif_providers_channel_idx ON public.notif_providers(channel, enabled, priority);

-- ---------------------------------------------------------
-- Templates + immutable versions
-- ---------------------------------------------------------
CREATE TABLE public.notif_templates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid,
  slug text NOT NULL,
  name text NOT NULL,
  description text,
  category text NOT NULL DEFAULT 'product',
  channels public.notif_channel[] NOT NULL DEFAULT '{email}',
  status public.notif_lifecycle NOT NULL DEFAULT 'draft',
  current_version int,
  variables jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (slug)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.notif_templates TO authenticated;
GRANT ALL ON public.notif_templates TO service_role;
ALTER TABLE public.notif_templates ENABLE ROW LEVEL SECURITY;
CREATE POLICY "notif_templates_read_staff" ON public.notif_templates FOR SELECT TO authenticated
  USING (has_role(auth.uid(),'admin') OR has_role(auth.uid(),'moderator'));
CREATE POLICY "notif_templates_admin_write" ON public.notif_templates FOR ALL TO authenticated
  USING (has_role(auth.uid(),'admin')) WITH CHECK (has_role(auth.uid(),'admin'));
CREATE TRIGGER notif_templates_touch BEFORE UPDATE ON public.notif_templates
  FOR EACH ROW EXECUTE FUNCTION public.notif_touch_updated_at();

CREATE TABLE public.notif_template_versions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  template_id uuid NOT NULL REFERENCES public.notif_templates(id) ON DELETE CASCADE,
  version int NOT NULL,
  channel public.notif_channel NOT NULL,
  locale text NOT NULL DEFAULT 'en',
  subject text,
  body_text text,
  body_html text,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  variables jsonb NOT NULL DEFAULT '[]'::jsonb,
  changelog text,
  status public.notif_lifecycle NOT NULL DEFAULT 'draft',
  author_id uuid,
  published_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (template_id, version, channel, locale)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.notif_template_versions TO authenticated;
GRANT ALL ON public.notif_template_versions TO service_role;
ALTER TABLE public.notif_template_versions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "notif_tv_read_staff" ON public.notif_template_versions FOR SELECT TO authenticated
  USING (has_role(auth.uid(),'admin') OR has_role(auth.uid(),'moderator'));
CREATE POLICY "notif_tv_admin_write" ON public.notif_template_versions FOR ALL TO authenticated
  USING (has_role(auth.uid(),'admin')) WITH CHECK (has_role(auth.uid(),'admin'));

-- published versions are immutable
CREATE OR REPLACE FUNCTION public.notif_template_version_immutable()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF OLD.status = 'published' AND NEW.status = 'published' AND (
     COALESCE(OLD.subject,'') <> COALESCE(NEW.subject,'')
     OR COALESCE(OLD.body_text,'') <> COALESCE(NEW.body_text,'')
     OR COALESCE(OLD.body_html,'') <> COALESCE(NEW.body_html,'')
     OR OLD.payload <> NEW.payload) THEN
    RAISE EXCEPTION 'Published template versions are immutable; create a new version';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER notif_tv_immutable BEFORE UPDATE ON public.notif_template_versions
  FOR EACH ROW EXECUTE FUNCTION public.notif_template_version_immutable();

-- ---------------------------------------------------------
-- Rules: domain event -> template + channels
-- ---------------------------------------------------------
CREATE TABLE public.notif_rules (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid,
  event_name text NOT NULL,
  name text NOT NULL,
  template_slug text NOT NULL,
  channels public.notif_channel[] NOT NULL DEFAULT '{inapp}',
  category text NOT NULL DEFAULT 'product',
  priority public.notif_priority NOT NULL DEFAULT 'normal',
  mandatory boolean NOT NULL DEFAULT false,
  conditions jsonb NOT NULL DEFAULT '{}'::jsonb,
  audience jsonb NOT NULL DEFAULT '{}'::jsonb,
  batch_window text,
  delay_seconds int NOT NULL DEFAULT 0,
  enabled boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.notif_rules TO authenticated;
GRANT ALL ON public.notif_rules TO service_role;
ALTER TABLE public.notif_rules ENABLE ROW LEVEL SECURITY;
CREATE POLICY "notif_rules_admin_all" ON public.notif_rules FOR ALL TO authenticated
  USING (has_role(auth.uid(),'admin')) WITH CHECK (has_role(auth.uid(),'admin'));
CREATE TRIGGER notif_rules_touch BEFORE UPDATE ON public.notif_rules
  FOR EACH ROW EXECUTE FUNCTION public.notif_touch_updated_at();
CREATE INDEX notif_rules_event_idx ON public.notif_rules(event_name) WHERE enabled;

-- ---------------------------------------------------------
-- Preferences (per user) and organization policies
-- ---------------------------------------------------------
CREATE TABLE public.notif_preferences (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  channel public.notif_channel NOT NULL,
  category text NOT NULL,
  enabled boolean NOT NULL DEFAULT true,
  frequency text NOT NULL DEFAULT 'immediate',
  locale text,
  timezone text,
  quiet_hours_start int,
  quiet_hours_end int,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, channel, category)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.notif_preferences TO authenticated;
GRANT ALL ON public.notif_preferences TO service_role;
ALTER TABLE public.notif_preferences ENABLE ROW LEVEL SECURITY;
CREATE POLICY "notif_prefs_own" ON public.notif_preferences FOR ALL TO authenticated
  USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE TRIGGER notif_prefs_touch BEFORE UPDATE ON public.notif_preferences
  FOR EACH ROW EXECUTE FUNCTION public.notif_touch_updated_at();

CREATE TABLE public.notif_org_policies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  allowed_channels public.notif_channel[] NOT NULL DEFAULT '{email,inapp}',
  mandatory_categories text[] NOT NULL DEFAULT '{security,transactional}',
  blocked_categories text[] NOT NULL DEFAULT '{}',
  quiet_hours_start int,
  quiet_hours_end int,
  timezone text NOT NULL DEFAULT 'UTC',
  approved_providers text[] NOT NULL DEFAULT '{}',
  max_per_user_per_day int NOT NULL DEFAULT 200,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organization_id)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.notif_org_policies TO authenticated;
GRANT ALL ON public.notif_org_policies TO service_role;
ALTER TABLE public.notif_org_policies ENABLE ROW LEVEL SECURITY;
CREATE POLICY "notif_org_policies_admin" ON public.notif_org_policies FOR ALL TO authenticated
  USING (has_role(auth.uid(),'admin')) WITH CHECK (has_role(auth.uid(),'admin'));
CREATE TRIGGER notif_org_policies_touch BEFORE UPDATE ON public.notif_org_policies
  FOR EACH ROW EXECUTE FUNCTION public.notif_touch_updated_at();

-- ---------------------------------------------------------
-- Messages (logical notification) + deliveries + attempts
-- ---------------------------------------------------------
CREATE TABLE public.notif_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid,
  organization_id uuid,
  event_name text,
  event_id uuid,
  rule_id uuid REFERENCES public.notif_rules(id) ON DELETE SET NULL,
  template_slug text,
  template_version int,
  category text NOT NULL DEFAULT 'product',
  priority public.notif_priority NOT NULL DEFAULT 'normal',
  user_id uuid,
  locale text NOT NULL DEFAULT 'en',
  variables jsonb NOT NULL DEFAULT '{}'::jsonb,
  dedupe_key text,
  trace_id text,
  scheduled_for timestamptz NOT NULL DEFAULT now(),
  batch_id uuid,
  campaign_id uuid,
  status public.notif_status NOT NULL DEFAULT 'queued',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.notif_messages TO authenticated;
GRANT ALL ON public.notif_messages TO service_role;
ALTER TABLE public.notif_messages ENABLE ROW LEVEL SECURITY;
CREATE POLICY "notif_messages_own_or_admin" ON public.notif_messages FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR has_role(auth.uid(),'admin'));
CREATE TRIGGER notif_messages_touch BEFORE UPDATE ON public.notif_messages
  FOR EACH ROW EXECUTE FUNCTION public.notif_touch_updated_at();
CREATE UNIQUE INDEX notif_messages_dedupe_uidx ON public.notif_messages(user_id, template_slug, dedupe_key)
  WHERE dedupe_key IS NOT NULL;
CREATE INDEX notif_messages_user_idx ON public.notif_messages(user_id, created_at DESC);
CREATE INDEX notif_messages_status_idx ON public.notif_messages(status, scheduled_for);

CREATE TABLE public.notif_deliveries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  message_id uuid NOT NULL REFERENCES public.notif_messages(id) ON DELETE CASCADE,
  tenant_id uuid,
  user_id uuid,
  channel public.notif_channel NOT NULL,
  destination_hash text,
  provider_id uuid REFERENCES public.notif_providers(id) ON DELETE SET NULL,
  provider_slug text,
  provider_message_id text,
  status public.notif_status NOT NULL DEFAULT 'queued',
  attempt_count int NOT NULL DEFAULT 0,
  failure_class public.notif_failure_class,
  failure_reason text,
  queued_at timestamptz NOT NULL DEFAULT now(),
  sent_at timestamptz,
  delivered_at timestamptz,
  opened_at timestamptz,
  clicked_at timestamptz,
  bounced_at timestamptz,
  complained_at timestamptz,
  latency_ms int,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.notif_deliveries TO authenticated;
GRANT ALL ON public.notif_deliveries TO service_role;
ALTER TABLE public.notif_deliveries ENABLE ROW LEVEL SECURITY;
CREATE POLICY "notif_deliveries_own_or_admin" ON public.notif_deliveries FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR has_role(auth.uid(),'admin'));
CREATE TRIGGER notif_deliveries_touch BEFORE UPDATE ON public.notif_deliveries
  FOR EACH ROW EXECUTE FUNCTION public.notif_touch_updated_at();
CREATE INDEX notif_deliveries_message_idx ON public.notif_deliveries(message_id);
CREATE INDEX notif_deliveries_status_idx ON public.notif_deliveries(channel, status, created_at DESC);
CREATE INDEX notif_deliveries_provider_msg_idx ON public.notif_deliveries(provider_message_id) WHERE provider_message_id IS NOT NULL;

CREATE TABLE public.notif_delivery_attempts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  delivery_id uuid NOT NULL REFERENCES public.notif_deliveries(id) ON DELETE CASCADE,
  attempt_no int NOT NULL,
  provider_slug text,
  status public.notif_status NOT NULL,
  http_status int,
  provider_response jsonb NOT NULL DEFAULT '{}'::jsonb,
  failure_class public.notif_failure_class,
  error text,
  duration_ms int,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (delivery_id, attempt_no)
);
GRANT SELECT ON public.notif_delivery_attempts TO authenticated;
GRANT ALL ON public.notif_delivery_attempts TO service_role;
ALTER TABLE public.notif_delivery_attempts ENABLE ROW LEVEL SECURITY;
CREATE POLICY "notif_attempts_admin_read" ON public.notif_delivery_attempts FOR SELECT TO authenticated
  USING (has_role(auth.uid(),'admin'));

-- ---------------------------------------------------------
-- Suppressions
-- ---------------------------------------------------------
CREATE TABLE public.notif_suppressions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  channel public.notif_channel NOT NULL,
  destination_hash text NOT NULL,
  destination_masked text,
  reason text NOT NULL,
  source text NOT NULL DEFAULT 'bounce',
  expires_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (channel, destination_hash)
);
GRANT SELECT ON public.notif_suppressions TO authenticated;
GRANT ALL ON public.notif_suppressions TO service_role;
ALTER TABLE public.notif_suppressions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "notif_suppressions_admin" ON public.notif_suppressions FOR SELECT TO authenticated
  USING (has_role(auth.uid(),'admin'));

-- ---------------------------------------------------------
-- In-app notification center
-- ---------------------------------------------------------
CREATE TABLE public.notif_inbox (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  tenant_id uuid,
  message_id uuid REFERENCES public.notif_messages(id) ON DELETE SET NULL,
  category text NOT NULL DEFAULT 'product',
  priority public.notif_priority NOT NULL DEFAULT 'normal',
  title text NOT NULL,
  body text,
  link text,
  icon text,
  actions jsonb NOT NULL DEFAULT '[]'::jsonb,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  read_at timestamptz,
  archived_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, UPDATE, DELETE ON public.notif_inbox TO authenticated;
GRANT ALL ON public.notif_inbox TO service_role;
ALTER TABLE public.notif_inbox ENABLE ROW LEVEL SECURITY;
CREATE POLICY "notif_inbox_own_read" ON public.notif_inbox FOR SELECT TO authenticated
  USING (user_id = auth.uid());
CREATE POLICY "notif_inbox_own_update" ON public.notif_inbox FOR UPDATE TO authenticated
  USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE POLICY "notif_inbox_own_delete" ON public.notif_inbox FOR DELETE TO authenticated
  USING (user_id = auth.uid());
CREATE INDEX notif_inbox_user_created_idx ON public.notif_inbox(user_id, created_at DESC);
CREATE INDEX notif_inbox_user_unread_idx ON public.notif_inbox(user_id) WHERE read_at IS NULL;

-- ---------------------------------------------------------
-- Push devices
-- ---------------------------------------------------------
CREATE TABLE public.notif_devices (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  platform text NOT NULL,
  token text NOT NULL,
  endpoint text,
  keys jsonb,
  browser text,
  app_version text,
  last_seen_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, token)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.notif_devices TO authenticated;
GRANT ALL ON public.notif_devices TO service_role;
ALTER TABLE public.notif_devices ENABLE ROW LEVEL SECURITY;
CREATE POLICY "notif_devices_own" ON public.notif_devices FOR ALL TO authenticated
  USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE TRIGGER notif_devices_touch BEFORE UPDATE ON public.notif_devices
  FOR EACH ROW EXECUTE FUNCTION public.notif_touch_updated_at();

-- ---------------------------------------------------------
-- Schedules, batches, campaigns
-- ---------------------------------------------------------
CREATE TABLE public.notif_schedules (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid,
  name text NOT NULL,
  template_slug text NOT NULL,
  channels public.notif_channel[] NOT NULL DEFAULT '{email}',
  audience jsonb NOT NULL DEFAULT '{}'::jsonb,
  variables jsonb NOT NULL DEFAULT '{}'::jsonb,
  cadence text NOT NULL DEFAULT 'once',
  cron_expression text,
  next_run_at timestamptz,
  last_run_at timestamptz,
  enabled boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.notif_schedules TO authenticated;
GRANT ALL ON public.notif_schedules TO service_role;
ALTER TABLE public.notif_schedules ENABLE ROW LEVEL SECURITY;
CREATE POLICY "notif_schedules_admin" ON public.notif_schedules FOR ALL TO authenticated
  USING (has_role(auth.uid(),'admin')) WITH CHECK (has_role(auth.uid(),'admin'));
CREATE TRIGGER notif_schedules_touch BEFORE UPDATE ON public.notif_schedules
  FOR EACH ROW EXECUTE FUNCTION public.notif_touch_updated_at();

CREATE TABLE public.notif_batches (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  cadence text NOT NULL DEFAULT 'daily',
  window_start timestamptz NOT NULL,
  window_end timestamptz NOT NULL,
  items jsonb NOT NULL DEFAULT '[]'::jsonb,
  item_count int NOT NULL DEFAULT 0,
  status public.notif_status NOT NULL DEFAULT 'queued',
  sent_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, cadence, window_start)
);
GRANT SELECT ON public.notif_batches TO authenticated;
GRANT ALL ON public.notif_batches TO service_role;
ALTER TABLE public.notif_batches ENABLE ROW LEVEL SECURITY;
CREATE POLICY "notif_batches_own_or_admin" ON public.notif_batches FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR has_role(auth.uid(),'admin'));

CREATE TABLE public.notif_campaigns (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid,
  name text NOT NULL,
  template_slug text NOT NULL,
  channel public.notif_channel NOT NULL DEFAULT 'email',
  category text NOT NULL DEFAULT 'marketing',
  audience jsonb NOT NULL DEFAULT '{}'::jsonb,
  status public.notif_lifecycle NOT NULL DEFAULT 'draft',
  scheduled_for timestamptz,
  sent_count int NOT NULL DEFAULT 0,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.notif_campaigns TO authenticated;
GRANT ALL ON public.notif_campaigns TO service_role;
ALTER TABLE public.notif_campaigns ENABLE ROW LEVEL SECURITY;
CREATE POLICY "notif_campaigns_admin" ON public.notif_campaigns FOR ALL TO authenticated
  USING (has_role(auth.uid(),'admin')) WITH CHECK (has_role(auth.uid(),'admin'));
CREATE TRIGGER notif_campaigns_touch BEFORE UPDATE ON public.notif_campaigns
  FOR EACH ROW EXECUTE FUNCTION public.notif_touch_updated_at();

-- ---------------------------------------------------------
-- Queue + DLQ
-- ---------------------------------------------------------
CREATE TABLE public.notif_queue (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  delivery_id uuid REFERENCES public.notif_deliveries(id) ON DELETE CASCADE,
  message_id uuid REFERENCES public.notif_messages(id) ON DELETE CASCADE,
  channel public.notif_channel NOT NULL,
  priority public.notif_priority NOT NULL DEFAULT 'normal',
  queue_name text NOT NULL DEFAULT 'standard',
  idempotency_key text,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  run_after timestamptz NOT NULL DEFAULT now(),
  attempts int NOT NULL DEFAULT 0,
  max_attempts int NOT NULL DEFAULT 6,
  timeout_seconds int NOT NULL DEFAULT 30,
  locked_at timestamptz,
  locked_by text,
  status text NOT NULL DEFAULT 'pending',
  last_error text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.notif_queue TO authenticated;
GRANT ALL ON public.notif_queue TO service_role;
ALTER TABLE public.notif_queue ENABLE ROW LEVEL SECURITY;
CREATE POLICY "notif_queue_admin_read" ON public.notif_queue FOR SELECT TO authenticated
  USING (has_role(auth.uid(),'admin'));
CREATE UNIQUE INDEX notif_queue_idem_uidx ON public.notif_queue(idempotency_key) WHERE idempotency_key IS NOT NULL;
CREATE INDEX notif_queue_pending_idx ON public.notif_queue(priority, run_after) WHERE status = 'pending';
CREATE TRIGGER notif_queue_touch BEFORE UPDATE ON public.notif_queue
  FOR EACH ROW EXECUTE FUNCTION public.notif_touch_updated_at();

CREATE TABLE public.notif_dead_letters (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  delivery_id uuid,
  message_id uuid,
  channel public.notif_channel NOT NULL,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  attempts int NOT NULL DEFAULT 0,
  failure_class public.notif_failure_class,
  last_error text,
  replayed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.notif_dead_letters TO authenticated;
GRANT ALL ON public.notif_dead_letters TO service_role;
ALTER TABLE public.notif_dead_letters ENABLE ROW LEVEL SECURITY;
CREATE POLICY "notif_dlq_admin" ON public.notif_dead_letters FOR SELECT TO authenticated
  USING (has_role(auth.uid(),'admin'));

-- ---------------------------------------------------------
-- Rate limit counters
-- ---------------------------------------------------------
CREATE TABLE public.notif_rate_counters (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  scope text NOT NULL,
  scope_key text NOT NULL,
  window_start timestamptz NOT NULL,
  window_seconds int NOT NULL DEFAULT 60,
  count int NOT NULL DEFAULT 0,
  limit_value int NOT NULL DEFAULT 100,
  UNIQUE (scope, scope_key, window_start, window_seconds)
);
GRANT ALL ON public.notif_rate_counters TO service_role;
ALTER TABLE public.notif_rate_counters ENABLE ROW LEVEL SECURITY;
CREATE POLICY "notif_rate_admin_read" ON public.notif_rate_counters FOR SELECT TO authenticated
  USING (has_role(auth.uid(),'admin'));

-- ---------------------------------------------------------
-- Platform events + analytics
-- ---------------------------------------------------------
CREATE TABLE public.notif_platform_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_type text NOT NULL,
  message_id uuid,
  delivery_id uuid,
  provider_slug text,
  channel public.notif_channel,
  user_id uuid,
  trace_id text,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.notif_platform_events TO authenticated;
GRANT ALL ON public.notif_platform_events TO service_role;
ALTER TABLE public.notif_platform_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY "notif_events_admin" ON public.notif_platform_events FOR SELECT TO authenticated
  USING (has_role(auth.uid(),'admin'));
CREATE INDEX notif_platform_events_type_idx ON public.notif_platform_events(event_type, created_at DESC);

CREATE TABLE public.notif_analytics_daily (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  day date NOT NULL,
  channel public.notif_channel NOT NULL,
  provider_slug text NOT NULL DEFAULT 'all',
  category text NOT NULL DEFAULT 'all',
  queued int NOT NULL DEFAULT 0,
  sent int NOT NULL DEFAULT 0,
  delivered int NOT NULL DEFAULT 0,
  failed int NOT NULL DEFAULT 0,
  bounced int NOT NULL DEFAULT 0,
  suppressed int NOT NULL DEFAULT 0,
  retried int NOT NULL DEFAULT 0,
  opened int NOT NULL DEFAULT 0,
  clicked int NOT NULL DEFAULT 0,
  avg_latency_ms int NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (day, channel, provider_slug, category)
);
GRANT SELECT ON public.notif_analytics_daily TO authenticated;
GRANT ALL ON public.notif_analytics_daily TO service_role;
ALTER TABLE public.notif_analytics_daily ENABLE ROW LEVEL SECURITY;
CREATE POLICY "notif_analytics_admin" ON public.notif_analytics_daily FOR SELECT TO authenticated
  USING (has_role(auth.uid(),'admin'));

-- ---------------------------------------------------------
-- Queue claim function (FOR UPDATE SKIP LOCKED)
-- ---------------------------------------------------------
CREATE OR REPLACE FUNCTION public.claim_notif_jobs(_limit int DEFAULT 25, _worker text DEFAULT 'worker')
RETURNS SETOF public.notif_queue
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  RETURN QUERY
  WITH picked AS (
    SELECT q.id FROM public.notif_queue q
    WHERE q.status = 'pending' AND q.run_after <= now()
    ORDER BY q.priority ASC, q.run_after ASC
    LIMIT GREATEST(1, LEAST(_limit, 200))
    FOR UPDATE SKIP LOCKED
  )
  UPDATE public.notif_queue q
     SET status = 'processing',
         locked_at = now(),
         locked_by = _worker,
         attempts = q.attempts + 1
   WHERE q.id IN (SELECT id FROM picked)
  RETURNING q.*;
END $$;
REVOKE ALL ON FUNCTION public.claim_notif_jobs(int, text) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_notif_jobs(int, text) TO service_role;

-- Unread count helper for the bell
CREATE OR REPLACE FUNCTION public.notif_unread_count()
RETURNS int LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT COUNT(*)::int FROM public.notif_inbox
   WHERE user_id = auth.uid() AND read_at IS NULL AND archived_at IS NULL
$$;
GRANT EXECUTE ON FUNCTION public.notif_unread_count() TO authenticated;
