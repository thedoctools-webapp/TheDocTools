
-- =========================================================
-- Customer Success Platform | Phase 11
-- =========================================================

-- ---------- agents / teams ----------
CREATE TABLE public.cs_teams (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid,
  name text NOT NULL,
  slug text NOT NULL,
  description text,
  routing_strategy text NOT NULL DEFAULT 'round_robin',
  is_active boolean NOT NULL DEFAULT true,
  deleted_at timestamptz,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, slug)
);

CREATE TABLE public.cs_agents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid,
  user_id uuid NOT NULL,
  display_name text,
  team_id uuid REFERENCES public.cs_teams(id) ON DELETE SET NULL,
  skills text[] NOT NULL DEFAULT '{}',
  languages text[] NOT NULL DEFAULT '{}',
  max_concurrent_tickets integer NOT NULL DEFAULT 25,
  max_concurrent_chats integer NOT NULL DEFAULT 4,
  availability text NOT NULL DEFAULT 'offline',
  working_hours jsonb NOT NULL DEFAULT '{}'::jsonb,
  timezone text NOT NULL DEFAULT 'UTC',
  is_active boolean NOT NULL DEFAULT true,
  last_seen_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, user_id)
);

CREATE OR REPLACE FUNCTION public.cs_is_agent(_user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.cs_agents a WHERE a.user_id = _user_id AND a.is_active)
      OR public.has_role(_user_id, 'admin')
      OR public.has_role(_user_id, 'super_admin')
      OR public.has_role(_user_id, 'support')
      OR public.has_role(_user_id, 'moderator');
$$;

CREATE OR REPLACE FUNCTION public.cs_is_admin(_user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT public.has_role(_user_id, 'admin') OR public.has_role(_user_id, 'super_admin');
$$;

-- ---------- configuration ----------
CREATE TABLE public.cs_ticket_statuses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid,
  slug text NOT NULL,
  label text NOT NULL,
  category text NOT NULL DEFAULT 'open',
  position integer NOT NULL DEFAULT 0,
  is_default boolean NOT NULL DEFAULT false,
  pauses_sla boolean NOT NULL DEFAULT false,
  is_terminal boolean NOT NULL DEFAULT false,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, slug)
);

CREATE TABLE public.cs_ticket_priorities (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid,
  slug text NOT NULL,
  label text NOT NULL,
  weight integer NOT NULL DEFAULT 0,
  color text,
  is_default boolean NOT NULL DEFAULT false,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, slug)
);

CREATE TABLE public.cs_queues (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid,
  name text NOT NULL,
  slug text NOT NULL,
  description text,
  team_id uuid REFERENCES public.cs_teams(id) ON DELETE SET NULL,
  assignment_strategy text NOT NULL DEFAULT 'round_robin',
  required_skills text[] NOT NULL DEFAULT '{}',
  match_rules jsonb NOT NULL DEFAULT '{}'::jsonb,
  position integer NOT NULL DEFAULT 0,
  is_default boolean NOT NULL DEFAULT false,
  is_active boolean NOT NULL DEFAULT true,
  deleted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, slug)
);

CREATE TABLE public.cs_business_hours (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid,
  name text NOT NULL,
  timezone text NOT NULL DEFAULT 'UTC',
  schedule jsonb NOT NULL DEFAULT '{}'::jsonb,
  is_default boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.cs_holidays (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_hours_id uuid NOT NULL REFERENCES public.cs_business_hours(id) ON DELETE CASCADE,
  name text NOT NULL,
  holiday_date date NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (business_hours_id, holiday_date)
);

CREATE TABLE public.cs_sla_policies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid,
  name text NOT NULL,
  description text,
  priority_slug text,
  plan_slug text,
  company_id uuid REFERENCES public.crm_companies(id) ON DELETE CASCADE,
  business_hours_id uuid REFERENCES public.cs_business_hours(id) ON DELETE SET NULL,
  first_response_minutes integer NOT NULL DEFAULT 240,
  resolution_minutes integer NOT NULL DEFAULT 1440,
  next_response_minutes integer,
  escalate_after_minutes integer,
  position integer NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- ---------- tickets ----------
CREATE TABLE public.cs_tickets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid,
  reference bigint GENERATED BY DEFAULT AS IDENTITY,
  subject text NOT NULL,
  description text,
  status_slug text NOT NULL DEFAULT 'new',
  priority_slug text NOT NULL DEFAULT 'normal',
  category text,
  tags text[] NOT NULL DEFAULT '{}',
  source text NOT NULL DEFAULT 'portal',
  source_ref text,
  queue_id uuid REFERENCES public.cs_queues(id) ON DELETE SET NULL,
  team_id uuid REFERENCES public.cs_teams(id) ON DELETE SET NULL,
  assignee_id uuid,
  requester_id uuid,
  requester_email text,
  requester_name text,
  contact_id uuid REFERENCES public.crm_contacts(id) ON DELETE SET NULL,
  company_id uuid REFERENCES public.crm_companies(id) ON DELETE SET NULL,
  org_id uuid,
  tool_slug text,
  incident_id uuid REFERENCES public.incidents(id) ON DELETE SET NULL,
  parent_ticket_id uuid REFERENCES public.cs_tickets(id) ON DELETE SET NULL,
  sla_policy_id uuid REFERENCES public.cs_sla_policies(id) ON DELETE SET NULL,
  first_response_due_at timestamptz,
  resolution_due_at timestamptz,
  first_responded_at timestamptz,
  resolved_at timestamptz,
  closed_at timestamptz,
  reopened_count integer NOT NULL DEFAULT 0,
  sla_paused_at timestamptz,
  sla_paused_ms bigint NOT NULL DEFAULT 0,
  first_response_breached boolean NOT NULL DEFAULT false,
  resolution_breached boolean NOT NULL DEFAULT false,
  breach_reason text,
  last_customer_reply_at timestamptz,
  last_agent_reply_at timestamptz,
  ai_summary text,
  ai_sentiment text,
  ai_intent text,
  ai_confidence numeric(5,4),
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  search_vector tsvector,
  deleted_at timestamptz,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX cs_tickets_status_idx ON public.cs_tickets (tenant_id, status_slug, created_at DESC);
CREATE INDEX cs_tickets_assignee_idx ON public.cs_tickets (assignee_id, status_slug);
CREATE INDEX cs_tickets_requester_idx ON public.cs_tickets (requester_id, created_at DESC);
CREATE INDEX cs_tickets_queue_idx ON public.cs_tickets (queue_id, priority_slug, created_at);
CREATE INDEX cs_tickets_company_idx ON public.cs_tickets (company_id, created_at DESC);
CREATE INDEX cs_tickets_search_idx ON public.cs_tickets USING gin (search_vector);
CREATE INDEX cs_tickets_open_idx ON public.cs_tickets (created_at DESC) WHERE deleted_at IS NULL AND closed_at IS NULL;

CREATE OR REPLACE FUNCTION public.cs_tickets_search_vector()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  NEW.search_vector :=
    setweight(to_tsvector('english', coalesce(NEW.subject, '')), 'A') ||
    setweight(to_tsvector('english', coalesce(NEW.description, '')), 'B') ||
    setweight(to_tsvector('english', coalesce(array_to_string(NEW.tags, ' '), '')), 'C');
  RETURN NEW;
END;
$$;
CREATE TRIGGER cs_tickets_search_vector_trg BEFORE INSERT OR UPDATE ON public.cs_tickets
  FOR EACH ROW EXECUTE FUNCTION public.cs_tickets_search_vector();

CREATE TABLE public.cs_ticket_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_id uuid NOT NULL REFERENCES public.cs_tickets(id) ON DELETE CASCADE,
  author_id uuid,
  author_type text NOT NULL DEFAULT 'customer',
  visibility text NOT NULL DEFAULT 'public',
  channel text NOT NULL DEFAULT 'portal',
  body text NOT NULL,
  body_html text,
  mentions uuid[] NOT NULL DEFAULT '{}',
  external_message_id text,
  delivery_status text NOT NULL DEFAULT 'delivered',
  ai_generated boolean NOT NULL DEFAULT false,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  deleted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT cs_ticket_messages_visibility_chk CHECK (visibility IN ('public','internal'))
);
CREATE INDEX cs_ticket_messages_ticket_idx ON public.cs_ticket_messages (ticket_id, created_at);

CREATE TABLE public.cs_ticket_attachments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_id uuid NOT NULL REFERENCES public.cs_tickets(id) ON DELETE CASCADE,
  message_id uuid REFERENCES public.cs_ticket_messages(id) ON DELETE CASCADE,
  file_asset_id uuid REFERENCES public.file_assets(id) ON DELETE SET NULL,
  storage_path text,
  file_name text NOT NULL,
  mime_type text,
  size_bytes bigint,
  visibility text NOT NULL DEFAULT 'public',
  virus_status text NOT NULL DEFAULT 'pending',
  uploaded_by uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX cs_ticket_attachments_ticket_idx ON public.cs_ticket_attachments (ticket_id);

CREATE TABLE public.cs_ticket_watchers (
  ticket_id uuid NOT NULL REFERENCES public.cs_tickets(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (ticket_id, user_id)
);

CREATE TABLE public.cs_ticket_links (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_id uuid NOT NULL REFERENCES public.cs_tickets(id) ON DELETE CASCADE,
  link_type text NOT NULL,
  target_type text NOT NULL,
  target_id uuid,
  target_ref text,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX cs_ticket_links_ticket_idx ON public.cs_ticket_links (ticket_id);

CREATE TABLE public.cs_ticket_assignments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_id uuid NOT NULL REFERENCES public.cs_tickets(id) ON DELETE CASCADE,
  agent_id uuid,
  team_id uuid REFERENCES public.cs_teams(id) ON DELETE SET NULL,
  assigned_by uuid,
  strategy text NOT NULL DEFAULT 'manual',
  reason text,
  unassigned_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX cs_ticket_assignments_ticket_idx ON public.cs_ticket_assignments (ticket_id, created_at DESC);

CREATE TABLE public.cs_ticket_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_id uuid NOT NULL REFERENCES public.cs_tickets(id) ON DELETE CASCADE,
  event_type text NOT NULL,
  actor_id uuid,
  actor_type text NOT NULL DEFAULT 'user',
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX cs_ticket_events_ticket_idx ON public.cs_ticket_events (ticket_id, created_at DESC);

-- ---------- automation ----------
CREATE TABLE public.cs_automations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid,
  name text NOT NULL,
  description text,
  trigger_type text NOT NULL,
  conditions jsonb NOT NULL DEFAULT '[]'::jsonb,
  actions jsonb NOT NULL DEFAULT '[]'::jsonb,
  position integer NOT NULL DEFAULT 0,
  is_enabled boolean NOT NULL DEFAULT false,
  last_run_at timestamptz,
  last_error text,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.cs_automation_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  automation_id uuid NOT NULL REFERENCES public.cs_automations(id) ON DELETE CASCADE,
  ticket_id uuid REFERENCES public.cs_tickets(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'succeeded',
  actions_applied jsonb NOT NULL DEFAULT '[]'::jsonb,
  error text,
  duration_ms integer,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX cs_automation_runs_idx ON public.cs_automation_runs (automation_id, created_at DESC);

-- ---------- live chat ----------
CREATE TABLE public.cs_chat_routing_rules (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid,
  name text NOT NULL,
  conditions jsonb NOT NULL DEFAULT '{}'::jsonb,
  team_id uuid REFERENCES public.cs_teams(id) ON DELETE SET NULL,
  required_skills text[] NOT NULL DEFAULT '{}',
  language text,
  position integer NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.cs_chats (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid,
  visitor_id text,
  customer_id uuid,
  contact_id uuid REFERENCES public.crm_contacts(id) ON DELETE SET NULL,
  company_id uuid REFERENCES public.crm_companies(id) ON DELETE SET NULL,
  agent_id uuid,
  team_id uuid REFERENCES public.cs_teams(id) ON DELETE SET NULL,
  status text NOT NULL DEFAULT 'queued',
  language text,
  priority_slug text NOT NULL DEFAULT 'normal',
  tool_slug text,
  page_url text,
  queued_at timestamptz NOT NULL DEFAULT now(),
  accepted_at timestamptz,
  ended_at timestamptz,
  transfer_count integer NOT NULL DEFAULT 0,
  escalated_ticket_id uuid REFERENCES public.cs_tickets(id) ON DELETE SET NULL,
  offline boolean NOT NULL DEFAULT false,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX cs_chats_status_idx ON public.cs_chats (status, queued_at);
CREATE INDEX cs_chats_agent_idx ON public.cs_chats (agent_id, status);

CREATE TABLE public.cs_chat_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  chat_id uuid NOT NULL REFERENCES public.cs_chats(id) ON DELETE CASCADE,
  author_id uuid,
  author_type text NOT NULL DEFAULT 'visitor',
  body text NOT NULL,
  attachment_path text,
  delivery_status text NOT NULL DEFAULT 'delivered',
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX cs_chat_messages_chat_idx ON public.cs_chat_messages (chat_id, created_at);

-- ---------- feedback / knowledge ----------
CREATE TABLE public.cs_feedback (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid,
  user_id uuid,
  contact_id uuid REFERENCES public.crm_contacts(id) ON DELETE SET NULL,
  company_id uuid REFERENCES public.crm_companies(id) ON DELETE SET NULL,
  feedback_type text NOT NULL DEFAULT 'suggestion',
  category text,
  rating integer,
  comment text,
  tool_slug text,
  feature_area text,
  ticket_id uuid REFERENCES public.cs_tickets(id) ON DELETE SET NULL,
  feature_request_id uuid REFERENCES public.feature_requests(id) ON DELETE SET NULL,
  source text NOT NULL DEFAULT 'portal',
  sentiment text,
  status text NOT NULL DEFAULT 'new',
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT cs_feedback_rating_chk CHECK (rating IS NULL OR (rating BETWEEN 1 AND 5))
);
CREATE INDEX cs_feedback_type_idx ON public.cs_feedback (feedback_type, created_at DESC);
CREATE INDEX cs_feedback_user_idx ON public.cs_feedback (user_id, created_at DESC);

CREATE TABLE public.cs_kb_article_feedback (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  article_type text NOT NULL DEFAULT 'doc_page',
  article_id uuid,
  article_path text,
  user_id uuid,
  helpful boolean NOT NULL,
  comment text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX cs_kb_article_feedback_idx ON public.cs_kb_article_feedback (article_id, created_at DESC);

CREATE TABLE public.cs_kb_article_views (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  article_type text NOT NULL DEFAULT 'doc_page',
  article_id uuid,
  article_path text,
  user_id uuid,
  ticket_id uuid REFERENCES public.cs_tickets(id) ON DELETE SET NULL,
  source text NOT NULL DEFAULT 'search',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX cs_kb_article_views_idx ON public.cs_kb_article_views (article_id, created_at DESC);

ALTER TABLE public.feature_requests
  ADD COLUMN IF NOT EXISTS product_area text,
  ADD COLUMN IF NOT EXISTS roadmap_state text NOT NULL DEFAULT 'submitted',
  ADD COLUMN IF NOT EXISTS priority_slug text,
  ADD COLUMN IF NOT EXISTS customer_impact integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS duplicate_of uuid REFERENCES public.feature_requests(id) ON DELETE SET NULL;

CREATE TABLE public.cs_feature_request_comments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id uuid NOT NULL REFERENCES public.feature_requests(id) ON DELETE CASCADE,
  author_id uuid NOT NULL,
  body text NOT NULL,
  visibility text NOT NULL DEFAULT 'public',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX cs_feature_request_comments_idx ON public.cs_feature_request_comments (request_id, created_at);

-- ---------- CSAT / NPS ----------
CREATE TABLE public.cs_csat_responses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid,
  survey_type text NOT NULL DEFAULT 'ticket',
  ticket_id uuid REFERENCES public.cs_tickets(id) ON DELETE SET NULL,
  chat_id uuid REFERENCES public.cs_chats(id) ON DELETE SET NULL,
  user_id uuid,
  company_id uuid REFERENCES public.crm_companies(id) ON DELETE SET NULL,
  agent_id uuid,
  team_id uuid REFERENCES public.cs_teams(id) ON DELETE SET NULL,
  score integer NOT NULL,
  comment text,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT cs_csat_score_chk CHECK (score BETWEEN 1 AND 5)
);
CREATE INDEX cs_csat_agent_idx ON public.cs_csat_responses (agent_id, created_at DESC);
CREATE UNIQUE INDEX cs_csat_ticket_unique ON public.cs_csat_responses (ticket_id) WHERE ticket_id IS NOT NULL;

CREATE TABLE public.cs_nps_campaigns (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid,
  name text NOT NULL,
  question text NOT NULL DEFAULT 'How likely are you to recommend us to a friend or colleague?',
  trigger_type text NOT NULL DEFAULT 'periodic',
  trigger_config jsonb NOT NULL DEFAULT '{}'::jsonb,
  audience jsonb NOT NULL DEFAULT '{}'::jsonb,
  min_days_between_surveys integer NOT NULL DEFAULT 90,
  is_active boolean NOT NULL DEFAULT false,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.cs_nps_responses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id uuid REFERENCES public.cs_nps_campaigns(id) ON DELETE SET NULL,
  tenant_id uuid,
  user_id uuid,
  contact_id uuid REFERENCES public.crm_contacts(id) ON DELETE SET NULL,
  company_id uuid REFERENCES public.crm_companies(id) ON DELETE SET NULL,
  score integer NOT NULL,
  classification text NOT NULL DEFAULT 'passive',
  comment text,
  segment text,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT cs_nps_score_chk CHECK (score BETWEEN 0 AND 10)
);
CREATE INDEX cs_nps_responses_idx ON public.cs_nps_responses (campaign_id, created_at DESC);
CREATE INDEX cs_nps_user_idx ON public.cs_nps_responses (user_id, created_at DESC);

CREATE OR REPLACE FUNCTION public.cs_nps_classify()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  NEW.classification := CASE
    WHEN NEW.score >= 9 THEN 'promoter'
    WHEN NEW.score >= 7 THEN 'passive'
    ELSE 'detractor' END;
  RETURN NEW;
END;
$$;
CREATE TRIGGER cs_nps_classify_trg BEFORE INSERT OR UPDATE OF score ON public.cs_nps_responses
  FOR EACH ROW EXECUTE FUNCTION public.cs_nps_classify();

-- ---------- customer health ----------
CREATE TABLE public.cs_health_models (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid,
  name text NOT NULL,
  description text,
  signals jsonb NOT NULL DEFAULT '[]'::jsonb,
  thresholds jsonb NOT NULL DEFAULT '{"healthy":80,"stable":60,"at_risk":40}'::jsonb,
  is_active boolean NOT NULL DEFAULT false,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.cs_health_scores (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid,
  model_id uuid REFERENCES public.cs_health_models(id) ON DELETE SET NULL,
  subject_type text NOT NULL DEFAULT 'company',
  company_id uuid REFERENCES public.crm_companies(id) ON DELETE CASCADE,
  user_id uuid,
  score numeric(6,2) NOT NULL,
  status text NOT NULL DEFAULT 'stable',
  risk_level text NOT NULL DEFAULT 'low',
  trend text NOT NULL DEFAULT 'flat',
  previous_score numeric(6,2),
  signal_breakdown jsonb NOT NULL DEFAULT '{}'::jsonb,
  computed_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX cs_health_scores_company_idx ON public.cs_health_scores (company_id, computed_at DESC);
CREATE INDEX cs_health_scores_status_idx ON public.cs_health_scores (status, computed_at DESC);

-- ---------- success management ----------
CREATE TABLE public.cs_success_plans (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid,
  company_id uuid REFERENCES public.crm_companies(id) ON DELETE CASCADE,
  contact_id uuid REFERENCES public.crm_contacts(id) ON DELETE SET NULL,
  name text NOT NULL,
  objective text,
  owner_id uuid,
  status text NOT NULL DEFAULT 'active',
  health_status text,
  start_date date,
  target_date date,
  progress_pct integer NOT NULL DEFAULT 0,
  risks jsonb NOT NULL DEFAULT '[]'::jsonb,
  outcomes jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.cs_success_milestones (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  plan_id uuid NOT NULL REFERENCES public.cs_success_plans(id) ON DELETE CASCADE,
  title text NOT NULL,
  description text,
  target_date date,
  completed_at timestamptz,
  position integer NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'pending',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.cs_success_tasks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  plan_id uuid REFERENCES public.cs_success_plans(id) ON DELETE CASCADE,
  milestone_id uuid REFERENCES public.cs_success_milestones(id) ON DELETE CASCADE,
  company_id uuid REFERENCES public.crm_companies(id) ON DELETE CASCADE,
  title text NOT NULL,
  description text,
  owner_id uuid,
  due_date date,
  priority text NOT NULL DEFAULT 'normal',
  status text NOT NULL DEFAULT 'open',
  completed_at timestamptz,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX cs_success_tasks_owner_idx ON public.cs_success_tasks (owner_id, status, due_date);

CREATE TABLE public.cs_success_activities (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid,
  plan_id uuid REFERENCES public.cs_success_plans(id) ON DELETE SET NULL,
  company_id uuid REFERENCES public.crm_companies(id) ON DELETE CASCADE,
  contact_id uuid REFERENCES public.crm_contacts(id) ON DELETE SET NULL,
  crm_activity_id uuid REFERENCES public.crm_activities(id) ON DELETE SET NULL,
  activity_type text NOT NULL DEFAULT 'check_in',
  subject text NOT NULL,
  notes text,
  outcome text,
  occurred_at timestamptz NOT NULL DEFAULT now(),
  owner_id uuid,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX cs_success_activities_company_idx ON public.cs_success_activities (company_id, occurred_at DESC);

-- ---------- escalations ----------
CREATE TABLE public.cs_escalations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid,
  ticket_id uuid REFERENCES public.cs_tickets(id) ON DELETE CASCADE,
  company_id uuid REFERENCES public.crm_companies(id) ON DELETE SET NULL,
  escalation_type text NOT NULL DEFAULT 'support',
  severity text NOT NULL DEFAULT 'medium',
  reason text NOT NULL,
  owner_id uuid,
  team_id uuid REFERENCES public.cs_teams(id) ON DELETE SET NULL,
  incident_id uuid REFERENCES public.incidents(id) ON DELETE SET NULL,
  status text NOT NULL DEFAULT 'open',
  sla_due_at timestamptz,
  acknowledged_at timestamptz,
  resolved_at timestamptz,
  resolution text,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX cs_escalations_status_idx ON public.cs_escalations (status, severity, created_at DESC);

CREATE TABLE public.cs_escalation_updates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  escalation_id uuid NOT NULL REFERENCES public.cs_escalations(id) ON DELETE CASCADE,
  author_id uuid,
  update_type text NOT NULL DEFAULT 'note',
  body text NOT NULL,
  visibility text NOT NULL DEFAULT 'internal',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX cs_escalation_updates_idx ON public.cs_escalation_updates (escalation_id, created_at);

-- =========================================================
-- GRANTS
-- =========================================================
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'cs_teams','cs_agents','cs_ticket_statuses','cs_ticket_priorities','cs_queues',
    'cs_business_hours','cs_holidays','cs_sla_policies','cs_tickets','cs_ticket_messages',
    'cs_ticket_attachments','cs_ticket_watchers','cs_ticket_links','cs_ticket_assignments',
    'cs_ticket_events','cs_automations','cs_automation_runs','cs_chat_routing_rules',
    'cs_chats','cs_chat_messages','cs_feedback','cs_kb_article_feedback','cs_kb_article_views',
    'cs_feature_request_comments','cs_csat_responses','cs_nps_campaigns','cs_nps_responses',
    'cs_health_models','cs_health_scores','cs_success_plans','cs_success_milestones',
    'cs_success_tasks','cs_success_activities','cs_escalations','cs_escalation_updates'
  ] LOOP
    EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON public.%I TO authenticated', t);
    EXECUTE format('GRANT ALL ON public.%I TO service_role', t);
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
  END LOOP;
END $$;

-- anonymous visitors: chat + KB signals only
GRANT SELECT, INSERT ON public.cs_chats TO anon;
GRANT SELECT, INSERT ON public.cs_chat_messages TO anon;
GRANT INSERT ON public.cs_kb_article_feedback TO anon;
GRANT INSERT ON public.cs_kb_article_views TO anon;
GRANT SELECT ON public.cs_ticket_statuses TO anon;
GRANT SELECT ON public.cs_ticket_priorities TO anon;

-- =========================================================
-- RLS POLICIES
-- =========================================================

-- config: staff read, admin write
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['cs_teams','cs_queues','cs_ticket_statuses','cs_ticket_priorities',
    'cs_business_hours','cs_holidays','cs_sla_policies','cs_automations','cs_chat_routing_rules',
    'cs_health_models','cs_nps_campaigns'] LOOP
    EXECUTE format('CREATE POLICY %I ON public.%I FOR SELECT TO authenticated USING (public.cs_is_agent(auth.uid()))', t||'_read', t);
    EXECUTE format('CREATE POLICY %I ON public.%I FOR ALL TO authenticated USING (public.cs_is_admin(auth.uid())) WITH CHECK (public.cs_is_admin(auth.uid()))', t||'_admin', t);
  END LOOP;
END $$;

-- statuses & priorities are publicly readable (portal needs labels)
CREATE POLICY cs_ticket_statuses_public ON public.cs_ticket_statuses FOR SELECT USING (is_active);
CREATE POLICY cs_ticket_priorities_public ON public.cs_ticket_priorities FOR SELECT USING (is_active);

-- agents
CREATE POLICY cs_agents_self ON public.cs_agents FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.cs_is_agent(auth.uid()));
CREATE POLICY cs_agents_self_update ON public.cs_agents FOR UPDATE TO authenticated
  USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE POLICY cs_agents_admin ON public.cs_agents FOR ALL TO authenticated
  USING (public.cs_is_admin(auth.uid())) WITH CHECK (public.cs_is_admin(auth.uid()));

-- tickets
CREATE POLICY cs_tickets_agent_all ON public.cs_tickets FOR ALL TO authenticated
  USING (public.cs_is_agent(auth.uid())) WITH CHECK (public.cs_is_agent(auth.uid()));
CREATE POLICY cs_tickets_requester_read ON public.cs_tickets FOR SELECT TO authenticated
  USING (requester_id = auth.uid() AND deleted_at IS NULL);
CREATE POLICY cs_tickets_requester_insert ON public.cs_tickets FOR INSERT TO authenticated
  WITH CHECK (requester_id = auth.uid());

-- ticket messages: internal notes hidden from customers
CREATE POLICY cs_ticket_messages_agent ON public.cs_ticket_messages FOR ALL TO authenticated
  USING (public.cs_is_agent(auth.uid())) WITH CHECK (public.cs_is_agent(auth.uid()));
CREATE POLICY cs_ticket_messages_requester_read ON public.cs_ticket_messages FOR SELECT TO authenticated
  USING (visibility = 'public' AND deleted_at IS NULL AND EXISTS (
    SELECT 1 FROM public.cs_tickets t WHERE t.id = ticket_id AND t.requester_id = auth.uid()));
CREATE POLICY cs_ticket_messages_requester_insert ON public.cs_ticket_messages FOR INSERT TO authenticated
  WITH CHECK (visibility = 'public' AND author_id = auth.uid() AND EXISTS (
    SELECT 1 FROM public.cs_tickets t WHERE t.id = ticket_id AND t.requester_id = auth.uid()));

-- attachments
CREATE POLICY cs_ticket_attachments_agent ON public.cs_ticket_attachments FOR ALL TO authenticated
  USING (public.cs_is_agent(auth.uid())) WITH CHECK (public.cs_is_agent(auth.uid()));
CREATE POLICY cs_ticket_attachments_requester ON public.cs_ticket_attachments FOR SELECT TO authenticated
  USING (visibility = 'public' AND EXISTS (
    SELECT 1 FROM public.cs_tickets t WHERE t.id = ticket_id AND t.requester_id = auth.uid()));

-- watchers / links / assignments / events: staff only
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['cs_ticket_watchers','cs_ticket_links','cs_ticket_assignments',
    'cs_ticket_events','cs_automation_runs','cs_escalation_updates'] LOOP
    EXECUTE format('CREATE POLICY %I ON public.%I FOR ALL TO authenticated USING (public.cs_is_agent(auth.uid())) WITH CHECK (public.cs_is_agent(auth.uid()))', t||'_agent', t);
  END LOOP;
END $$;

-- chats
CREATE POLICY cs_chats_agent ON public.cs_chats FOR ALL TO authenticated
  USING (public.cs_is_agent(auth.uid())) WITH CHECK (public.cs_is_agent(auth.uid()));
CREATE POLICY cs_chats_customer_read ON public.cs_chats FOR SELECT TO authenticated
  USING (customer_id = auth.uid());
CREATE POLICY cs_chats_customer_insert ON public.cs_chats FOR INSERT TO authenticated
  WITH CHECK (customer_id = auth.uid());
CREATE POLICY cs_chats_visitor_insert ON public.cs_chats FOR INSERT TO anon
  WITH CHECK (customer_id IS NULL AND visitor_id IS NOT NULL);
CREATE POLICY cs_chats_visitor_read ON public.cs_chats FOR SELECT TO anon
  USING (customer_id IS NULL AND visitor_id IS NOT NULL AND ended_at IS NULL);

CREATE POLICY cs_chat_messages_agent ON public.cs_chat_messages FOR ALL TO authenticated
  USING (public.cs_is_agent(auth.uid())) WITH CHECK (public.cs_is_agent(auth.uid()));
CREATE POLICY cs_chat_messages_customer ON public.cs_chat_messages FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.cs_chats c WHERE c.id = chat_id AND c.customer_id = auth.uid()));
CREATE POLICY cs_chat_messages_customer_insert ON public.cs_chat_messages FOR INSERT TO authenticated
  WITH CHECK (author_id = auth.uid() AND EXISTS (
    SELECT 1 FROM public.cs_chats c WHERE c.id = chat_id AND c.customer_id = auth.uid() AND c.ended_at IS NULL));
CREATE POLICY cs_chat_messages_visitor_insert ON public.cs_chat_messages FOR INSERT TO anon
  WITH CHECK (author_type = 'visitor' AND EXISTS (
    SELECT 1 FROM public.cs_chats c WHERE c.id = chat_id AND c.customer_id IS NULL AND c.ended_at IS NULL));
CREATE POLICY cs_chat_messages_visitor_read ON public.cs_chat_messages FOR SELECT TO anon
  USING (EXISTS (SELECT 1 FROM public.cs_chats c WHERE c.id = chat_id AND c.customer_id IS NULL AND c.ended_at IS NULL));

-- feedback
CREATE POLICY cs_feedback_agent ON public.cs_feedback FOR ALL TO authenticated
  USING (public.cs_is_agent(auth.uid())) WITH CHECK (public.cs_is_agent(auth.uid()));
CREATE POLICY cs_feedback_own_read ON public.cs_feedback FOR SELECT TO authenticated
  USING (user_id = auth.uid());
CREATE POLICY cs_feedback_own_insert ON public.cs_feedback FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid());

-- kb signals
CREATE POLICY cs_kb_article_feedback_insert ON public.cs_kb_article_feedback FOR INSERT TO authenticated
  WITH CHECK (user_id IS NULL OR user_id = auth.uid());
CREATE POLICY cs_kb_article_feedback_anon ON public.cs_kb_article_feedback FOR INSERT TO anon
  WITH CHECK (user_id IS NULL);
CREATE POLICY cs_kb_article_feedback_read ON public.cs_kb_article_feedback FOR SELECT TO authenticated
  USING (public.cs_is_agent(auth.uid()));
CREATE POLICY cs_kb_article_views_insert ON public.cs_kb_article_views FOR INSERT TO authenticated
  WITH CHECK (user_id IS NULL OR user_id = auth.uid());
CREATE POLICY cs_kb_article_views_anon ON public.cs_kb_article_views FOR INSERT TO anon
  WITH CHECK (user_id IS NULL);
CREATE POLICY cs_kb_article_views_read ON public.cs_kb_article_views FOR SELECT TO authenticated
  USING (public.cs_is_agent(auth.uid()));

-- feature request comments
CREATE POLICY cs_frc_read ON public.cs_feature_request_comments FOR SELECT TO authenticated
  USING (visibility = 'public' OR public.cs_is_agent(auth.uid()));
CREATE POLICY cs_frc_insert ON public.cs_feature_request_comments FOR INSERT TO authenticated
  WITH CHECK (author_id = auth.uid() AND (visibility = 'public' OR public.cs_is_agent(auth.uid())));
CREATE POLICY cs_frc_update ON public.cs_feature_request_comments FOR UPDATE TO authenticated
  USING (author_id = auth.uid() OR public.cs_is_agent(auth.uid()))
  WITH CHECK (author_id = auth.uid() OR public.cs_is_agent(auth.uid()));
CREATE POLICY cs_frc_delete ON public.cs_feature_request_comments FOR DELETE TO authenticated
  USING (author_id = auth.uid() OR public.cs_is_admin(auth.uid()));

-- CSAT
CREATE POLICY cs_csat_agent_read ON public.cs_csat_responses FOR SELECT TO authenticated
  USING (public.cs_is_agent(auth.uid()));
CREATE POLICY cs_csat_own ON public.cs_csat_responses FOR SELECT TO authenticated
  USING (user_id = auth.uid());
CREATE POLICY cs_csat_insert ON public.cs_csat_responses FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid());
CREATE POLICY cs_csat_admin ON public.cs_csat_responses FOR ALL TO authenticated
  USING (public.cs_is_admin(auth.uid())) WITH CHECK (public.cs_is_admin(auth.uid()));

-- NPS responses
CREATE POLICY cs_nps_agent_read ON public.cs_nps_responses FOR SELECT TO authenticated
  USING (public.cs_is_agent(auth.uid()));
CREATE POLICY cs_nps_own ON public.cs_nps_responses FOR SELECT TO authenticated
  USING (user_id = auth.uid());
CREATE POLICY cs_nps_insert ON public.cs_nps_responses FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid());
CREATE POLICY cs_nps_admin ON public.cs_nps_responses FOR ALL TO authenticated
  USING (public.cs_is_admin(auth.uid())) WITH CHECK (public.cs_is_admin(auth.uid()));

-- health scores
CREATE POLICY cs_health_scores_agent ON public.cs_health_scores FOR ALL TO authenticated
  USING (public.cs_is_agent(auth.uid())) WITH CHECK (public.cs_is_agent(auth.uid()));
CREATE POLICY cs_health_scores_own ON public.cs_health_scores FOR SELECT TO authenticated
  USING (user_id = auth.uid());

-- success management (staff)
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['cs_success_plans','cs_success_milestones','cs_success_tasks',
    'cs_success_activities','cs_escalations'] LOOP
    EXECUTE format('CREATE POLICY %I ON public.%I FOR ALL TO authenticated USING (public.cs_is_agent(auth.uid())) WITH CHECK (public.cs_is_agent(auth.uid()))', t||'_agent', t);
  END LOOP;
END $$;

-- =========================================================
-- updated_at triggers
-- =========================================================
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'cs_teams','cs_agents','cs_ticket_statuses','cs_ticket_priorities','cs_queues',
    'cs_business_hours','cs_sla_policies','cs_tickets','cs_ticket_messages','cs_automations',
    'cs_chat_routing_rules','cs_chats','cs_feedback','cs_feature_request_comments',
    'cs_nps_campaigns','cs_health_models','cs_success_plans','cs_success_milestones',
    'cs_success_tasks','cs_success_activities','cs_escalations'
  ] LOOP
    EXECUTE format('CREATE TRIGGER %I BEFORE UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column()', 'set_updated_at_'||t, t);
  END LOOP;
END $$;

-- =========================================================
-- Domain events -> outbox
-- =========================================================
CREATE OR REPLACE FUNCTION public.cs_emit_ticket_event()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE evt text;
BEGIN
  IF TG_OP = 'INSERT' THEN
    evt := 'TicketCreated';
  ELSIF NEW.status_slug IS DISTINCT FROM OLD.status_slug THEN
    evt := CASE
      WHEN NEW.resolved_at IS NOT NULL AND OLD.resolved_at IS NULL THEN 'TicketResolved'
      WHEN NEW.closed_at IS NOT NULL AND OLD.closed_at IS NULL THEN 'TicketClosed'
      WHEN OLD.closed_at IS NOT NULL AND NEW.closed_at IS NULL THEN 'TicketReopened'
      ELSE 'TicketUpdated' END;
  ELSIF NEW.assignee_id IS DISTINCT FROM OLD.assignee_id THEN
    evt := 'TicketAssigned';
  ELSIF (NEW.first_response_breached AND NOT OLD.first_response_breached)
     OR (NEW.resolution_breached AND NOT OLD.resolution_breached) THEN
    evt := 'SLABreached';
  ELSE
    evt := 'TicketUpdated';
  END IF;

  PERFORM public.enqueue_outbox('customer_success', NEW.id::text, evt, jsonb_build_object(
    'ticket_id', NEW.id,
    'reference', NEW.reference,
    'status', NEW.status_slug,
    'priority', NEW.priority_slug,
    'queue_id', NEW.queue_id,
    'assignee_id', NEW.assignee_id,
    'company_id', NEW.company_id,
    'requester_id', NEW.requester_id
  ));

  INSERT INTO public.cs_ticket_events (ticket_id, event_type, actor_id, actor_type, payload)
  VALUES (NEW.id, evt, auth.uid(), 'user', jsonb_build_object('status', NEW.status_slug, 'priority', NEW.priority_slug));

  RETURN NEW;
END;
$$;
CREATE TRIGGER cs_tickets_emit_trg AFTER INSERT OR UPDATE ON public.cs_tickets
  FOR EACH ROW EXECUTE FUNCTION public.cs_emit_ticket_event();

CREATE OR REPLACE FUNCTION public.cs_emit_simple_event()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  PERFORM public.enqueue_outbox('customer_success', NEW.id::text, TG_ARGV[0], to_jsonb(NEW));
  RETURN NEW;
END;
$$;
CREATE TRIGGER cs_feedback_emit_trg AFTER INSERT ON public.cs_feedback
  FOR EACH ROW EXECUTE FUNCTION public.cs_emit_simple_event('FeedbackSubmitted');
CREATE TRIGGER cs_csat_emit_trg AFTER INSERT ON public.cs_csat_responses
  FOR EACH ROW EXECUTE FUNCTION public.cs_emit_simple_event('CSATSubmitted');
CREATE TRIGGER cs_nps_emit_trg AFTER INSERT ON public.cs_nps_responses
  FOR EACH ROW EXECUTE FUNCTION public.cs_emit_simple_event('NPSSubmitted');
CREATE TRIGGER cs_escalations_emit_trg AFTER INSERT ON public.cs_escalations
  FOR EACH ROW EXECUTE FUNCTION public.cs_emit_simple_event('EscalationCreated');
CREATE TRIGGER cs_chats_emit_trg AFTER INSERT ON public.cs_chats
  FOR EACH ROW EXECUTE FUNCTION public.cs_emit_simple_event('ChatStarted');

CREATE OR REPLACE FUNCTION public.cs_emit_health_event()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  PERFORM public.enqueue_outbox('customer_success', NEW.id::text, 'CustomerHealthChanged', to_jsonb(NEW));
  IF NEW.risk_level IN ('high','critical') THEN
    PERFORM public.enqueue_outbox('customer_success', NEW.id::text, 'CustomerAtRisk', to_jsonb(NEW));
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER cs_health_scores_emit_trg AFTER INSERT ON public.cs_health_scores
  FOR EACH ROW EXECUTE FUNCTION public.cs_emit_health_event();

-- =========================================================
-- Analytics helper
-- =========================================================
CREATE OR REPLACE FUNCTION public.cs_support_metrics(_since timestamptz DEFAULT now() - interval '30 days')
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT jsonb_build_object(
    'tickets_total', (SELECT count(*) FROM cs_tickets WHERE created_at >= _since AND deleted_at IS NULL),
    'tickets_open', (SELECT count(*) FROM cs_tickets WHERE closed_at IS NULL AND deleted_at IS NULL),
    'first_response_p50_minutes', (
      SELECT round(percentile_cont(0.5) WITHIN GROUP (
        ORDER BY EXTRACT(EPOCH FROM (first_responded_at - created_at))/60)::numeric, 1)
      FROM cs_tickets WHERE first_responded_at IS NOT NULL AND created_at >= _since),
    'resolution_p50_minutes', (
      SELECT round(percentile_cont(0.5) WITHIN GROUP (
        ORDER BY EXTRACT(EPOCH FROM (resolved_at - created_at))/60)::numeric, 1)
      FROM cs_tickets WHERE resolved_at IS NOT NULL AND created_at >= _since),
    'sla_breaches', (SELECT count(*) FROM cs_tickets
      WHERE created_at >= _since AND (first_response_breached OR resolution_breached)),
    'csat_avg', (SELECT round(avg(score)::numeric, 2) FROM cs_csat_responses WHERE created_at >= _since),
    'csat_responses', (SELECT count(*) FROM cs_csat_responses WHERE created_at >= _since),
    'nps', (
      SELECT CASE WHEN count(*) = 0 THEN NULL ELSE round(
        (100.0 * count(*) FILTER (WHERE classification = 'promoter') / count(*)) -
        (100.0 * count(*) FILTER (WHERE classification = 'detractor') / count(*)), 1) END
      FROM cs_nps_responses WHERE created_at >= _since),
    'chats_total', (SELECT count(*) FROM cs_chats WHERE created_at >= _since),
    'escalations_open', (SELECT count(*) FROM cs_escalations WHERE status <> 'resolved'),
    'at_risk_accounts', (SELECT count(DISTINCT company_id) FROM cs_health_scores
      WHERE risk_level IN ('high','critical') AND computed_at >= now() - interval '7 days')
  );
$$;
REVOKE ALL ON FUNCTION public.cs_support_metrics(timestamptz) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.cs_support_metrics(timestamptz) TO authenticated, service_role;

-- =========================================================
-- Seeds
-- =========================================================
INSERT INTO public.cs_ticket_statuses (slug, label, category, position, is_default, pauses_sla, is_terminal) VALUES
  ('new','New','open',0,true,false,false),
  ('open','Open','open',1,false,false,false),
  ('pending','Pending','pending',2,false,false,false),
  ('waiting_customer','Waiting on Customer','pending',3,false,true,false),
  ('waiting_internal','Waiting on Internal Team','pending',4,false,true,false),
  ('resolved','Resolved','resolved',5,false,false,true),
  ('closed','Closed','closed',6,false,false,true)
ON CONFLICT DO NOTHING;

INSERT INTO public.cs_ticket_priorities (slug, label, weight, color, is_default) VALUES
  ('low','Low',10,'#64748b',false),
  ('normal','Normal',20,'#5B8CFF',true),
  ('high','High',30,'#f59e0b',false),
  ('urgent','Urgent',40,'#f97316',false),
  ('critical','Critical',50,'#ef4444',false)
ON CONFLICT DO NOTHING;

INSERT INTO public.cs_business_hours (name, timezone, schedule, is_default) VALUES
  ('24x7','UTC','{"mon":["00:00","24:00"],"tue":["00:00","24:00"],"wed":["00:00","24:00"],"thu":["00:00","24:00"],"fri":["00:00","24:00"],"sat":["00:00","24:00"],"sun":["00:00","24:00"]}'::jsonb, true),
  ('Business hours (Mon-Fri 9-18 UTC)','UTC','{"mon":["09:00","18:00"],"tue":["09:00","18:00"],"wed":["09:00","18:00"],"thu":["09:00","18:00"],"fri":["09:00","18:00"]}'::jsonb, false)
ON CONFLICT DO NOTHING;

INSERT INTO public.cs_teams (name, slug, description) VALUES
  ('Tier 1 Support','tier-1','First-line support triage'),
  ('Tier 2 Technical','tier-2','Deep technical investigation'),
  ('Billing Support','billing','Invoices, plans and payments'),
  ('Customer Success','customer-success','Account health, onboarding and reviews')
ON CONFLICT DO NOTHING;

INSERT INTO public.cs_queues (name, slug, description, assignment_strategy, position, is_default)
SELECT 'General','general','Default intake queue','round_robin',0,true
WHERE NOT EXISTS (SELECT 1 FROM public.cs_queues WHERE slug = 'general');
INSERT INTO public.cs_queues (name, slug, description, assignment_strategy, position)
SELECT 'Technical','technical','Tool and API issues','skill_based',1
WHERE NOT EXISTS (SELECT 1 FROM public.cs_queues WHERE slug = 'technical');
INSERT INTO public.cs_queues (name, slug, description, assignment_strategy, position)
SELECT 'Billing','billing','Subscription and invoice questions','load_based',2
WHERE NOT EXISTS (SELECT 1 FROM public.cs_queues WHERE slug = 'billing');

INSERT INTO public.cs_sla_policies (name, description, priority_slug, first_response_minutes, resolution_minutes, escalate_after_minutes, position, business_hours_id)
SELECT v.name, v.description, v.priority_slug, v.frm, v.rm, v.eam, v.pos, (SELECT id FROM public.cs_business_hours WHERE is_default LIMIT 1)
FROM (VALUES
  ('Critical SLA','Critical incidents','critical',15,240,30,0),
  ('Urgent SLA','Urgent issues','urgent',30,480,60,1),
  ('High SLA','High priority','high',120,1440,240,2),
  ('Normal SLA','Standard support','normal',240,2880,NULL,3),
  ('Low SLA','Low priority','low',480,5760,NULL,4)
) AS v(name, description, priority_slug, frm, rm, eam, pos)
WHERE NOT EXISTS (SELECT 1 FROM public.cs_sla_policies);

INSERT INTO public.cs_health_models (name, description, signals, is_active)
SELECT 'Default health model','Weighted signals across usage, support and satisfaction',
'[{"key":"product_usage","weight":25,"source":"analytics_events","direction":"positive"},
  {"key":"login_frequency","weight":10,"source":"auth","direction":"positive"},
  {"key":"tool_usage","weight":15,"source":"tool_runs","direction":"positive"},
  {"key":"api_usage","weight":10,"source":"api_request_logs","direction":"positive"},
  {"key":"support_volume","weight":10,"source":"cs_tickets","direction":"negative"},
  {"key":"csat","weight":10,"source":"cs_csat_responses","direction":"positive"},
  {"key":"nps","weight":10,"source":"cs_nps_responses","direction":"positive"},
  {"key":"payment_status","weight":10,"source":"billing","direction":"positive"}]'::jsonb, true
WHERE NOT EXISTS (SELECT 1 FROM public.cs_health_models);
