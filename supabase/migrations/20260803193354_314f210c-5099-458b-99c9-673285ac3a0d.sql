
-- ============ helpers ============
CREATE OR REPLACE FUNCTION public.crm_is_staff()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT public.has_role(auth.uid(), 'admin')
      OR public.has_role(auth.uid(), 'manager')
      OR public.has_role(auth.uid(), 'moderator')
      OR public.has_role(auth.uid(), 'support')
      OR public.has_role(auth.uid(), 'marketing_manager');
$$;

CREATE OR REPLACE FUNCTION public.crm_is_manager()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT public.has_role(auth.uid(), 'admin')
      OR public.has_role(auth.uid(), 'manager')
      OR public.has_role(auth.uid(), 'marketing_manager');
$$;

-- ============ CRM ============
CREATE TABLE public.crm_companies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  domain text,
  industry text,
  size text,
  country text,
  annual_revenue numeric(14,2),
  website text,
  phone text,
  description text,
  tags text[] NOT NULL DEFAULT '{}',
  custom_fields jsonb NOT NULL DEFAULT '{}'::jsonb,
  owner_id uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.crm_contacts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  first_name text,
  last_name text,
  email text,
  phone text,
  job_title text,
  company_id uuid REFERENCES public.crm_companies(id) ON DELETE SET NULL,
  lifecycle_stage text NOT NULL DEFAULT 'lead',
  status text NOT NULL DEFAULT 'open',
  lead_source text,
  lead_score integer NOT NULL DEFAULT 0,
  user_id uuid,
  marketing_consent boolean NOT NULL DEFAULT false,
  unsubscribed boolean NOT NULL DEFAULT false,
  tags text[] NOT NULL DEFAULT '{}',
  custom_fields jsonb NOT NULL DEFAULT '{}'::jsonb,
  last_activity_at timestamptz,
  owner_id uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX crm_contacts_email_idx ON public.crm_contacts (lower(email));
CREATE INDEX crm_contacts_stage_idx ON public.crm_contacts (lifecycle_stage);

CREATE TABLE public.crm_pipelines (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  description text,
  is_default boolean NOT NULL DEFAULT false,
  archived boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.crm_pipeline_stages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  pipeline_id uuid NOT NULL REFERENCES public.crm_pipelines(id) ON DELETE CASCADE,
  name text NOT NULL,
  position integer NOT NULL DEFAULT 0,
  win_probability numeric(5,2) NOT NULL DEFAULT 0,
  is_won boolean NOT NULL DEFAULT false,
  is_lost boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (pipeline_id, name)
);

CREATE TABLE public.crm_deals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  pipeline_id uuid REFERENCES public.crm_pipelines(id) ON DELETE SET NULL,
  stage_id uuid REFERENCES public.crm_pipeline_stages(id) ON DELETE SET NULL,
  contact_id uuid REFERENCES public.crm_contacts(id) ON DELETE SET NULL,
  company_id uuid REFERENCES public.crm_companies(id) ON DELETE SET NULL,
  value_amount numeric(14,2) NOT NULL DEFAULT 0,
  currency text NOT NULL DEFAULT 'USD',
  probability numeric(5,2) NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'open',
  close_reason text,
  expected_close_date date,
  closed_at timestamptz,
  source text,
  tags text[] NOT NULL DEFAULT '{}',
  custom_fields jsonb NOT NULL DEFAULT '{}'::jsonb,
  owner_id uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX crm_deals_stage_idx ON public.crm_deals (stage_id, status);

CREATE TABLE public.crm_activities (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  activity_type text NOT NULL DEFAULT 'note',
  subject text NOT NULL,
  body text,
  contact_id uuid REFERENCES public.crm_contacts(id) ON DELETE CASCADE,
  company_id uuid REFERENCES public.crm_companies(id) ON DELETE CASCADE,
  deal_id uuid REFERENCES public.crm_deals(id) ON DELETE CASCADE,
  due_at timestamptz,
  completed_at timestamptz,
  duration_minutes integer,
  outcome text,
  owner_id uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX crm_activities_contact_idx ON public.crm_activities (contact_id, created_at DESC);

CREATE TABLE public.crm_notes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  body text NOT NULL,
  pinned boolean NOT NULL DEFAULT false,
  contact_id uuid REFERENCES public.crm_contacts(id) ON DELETE CASCADE,
  company_id uuid REFERENCES public.crm_companies(id) ON DELETE CASCADE,
  deal_id uuid REFERENCES public.crm_deals(id) ON DELETE CASCADE,
  owner_id uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.crm_tasks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  description text,
  due_at timestamptz,
  priority text NOT NULL DEFAULT 'normal',
  status text NOT NULL DEFAULT 'open',
  assignee_id uuid,
  contact_id uuid REFERENCES public.crm_contacts(id) ON DELETE CASCADE,
  company_id uuid REFERENCES public.crm_companies(id) ON DELETE CASCADE,
  deal_id uuid REFERENCES public.crm_deals(id) ON DELETE CASCADE,
  completed_at timestamptz,
  owner_id uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX crm_tasks_status_idx ON public.crm_tasks (status, due_at);

CREATE TABLE public.crm_automations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  description text,
  trigger_type text NOT NULL,
  trigger_config jsonb NOT NULL DEFAULT '{}'::jsonb,
  conditions jsonb NOT NULL DEFAULT '[]'::jsonb,
  actions jsonb NOT NULL DEFAULT '[]'::jsonb,
  enabled boolean NOT NULL DEFAULT false,
  last_run_at timestamptz,
  run_count integer NOT NULL DEFAULT 0,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.crm_automation_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  automation_id uuid NOT NULL REFERENCES public.crm_automations(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'running',
  trigger_payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  log jsonb NOT NULL DEFAULT '[]'::jsonb,
  error text,
  started_at timestamptz NOT NULL DEFAULT now(),
  finished_at timestamptz
);

-- ============ MARKETING ============
CREATE TABLE public.mkt_campaigns (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  slug text UNIQUE,
  channel text NOT NULL DEFAULT 'email',
  objective text,
  status text NOT NULL DEFAULT 'draft',
  budget_usd numeric(12,2) NOT NULL DEFAULT 0,
  spend_usd numeric(12,2) NOT NULL DEFAULT 0,
  starts_at timestamptz,
  ends_at timestamptz,
  utm jsonb NOT NULL DEFAULT '{}'::jsonb,
  metrics jsonb NOT NULL DEFAULT '{}'::jsonb,
  owner_id uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.mkt_email_templates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  subject text NOT NULL,
  preheader text,
  html_body text NOT NULL DEFAULT '',
  text_body text,
  variables jsonb NOT NULL DEFAULT '[]'::jsonb,
  archived boolean NOT NULL DEFAULT false,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.mkt_email_broadcasts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id uuid REFERENCES public.mkt_campaigns(id) ON DELETE SET NULL,
  template_id uuid REFERENCES public.mkt_email_templates(id) ON DELETE SET NULL,
  name text NOT NULL,
  subject text NOT NULL,
  audience_filter jsonb NOT NULL DEFAULT '{}'::jsonb,
  status text NOT NULL DEFAULT 'draft',
  scheduled_at timestamptz,
  sent_at timestamptz,
  sent_count integer NOT NULL DEFAULT 0,
  open_count integer NOT NULL DEFAULT 0,
  click_count integer NOT NULL DEFAULT 0,
  bounce_count integer NOT NULL DEFAULT 0,
  unsubscribe_count integer NOT NULL DEFAULT 0,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.mkt_email_recipients (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  broadcast_id uuid NOT NULL REFERENCES public.mkt_email_broadcasts(id) ON DELETE CASCADE,
  contact_id uuid REFERENCES public.crm_contacts(id) ON DELETE SET NULL,
  email text NOT NULL,
  state text NOT NULL DEFAULT 'queued',
  sent_at timestamptz,
  opened_at timestamptz,
  clicked_at timestamptz,
  bounced_at timestamptz,
  unsubscribed_at timestamptz,
  error text,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (broadcast_id, email)
);
CREATE INDEX mkt_email_recipients_state_idx ON public.mkt_email_recipients (broadcast_id, state);

CREATE TABLE public.mkt_newsletter_issues (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  issue_number integer,
  title text NOT NULL,
  slug text UNIQUE NOT NULL,
  summary text,
  content_md text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'draft',
  published_at timestamptz,
  broadcast_id uuid REFERENCES public.mkt_email_broadcasts(id) ON DELETE SET NULL,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.mkt_landing_pages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text UNIQUE NOT NULL,
  title text NOT NULL,
  headline text,
  subheadline text,
  sections jsonb NOT NULL DEFAULT '[]'::jsonb,
  theme jsonb NOT NULL DEFAULT '{}'::jsonb,
  cta_label text,
  cta_href text,
  seo jsonb NOT NULL DEFAULT '{}'::jsonb,
  campaign_id uuid REFERENCES public.mkt_campaigns(id) ON DELETE SET NULL,
  status text NOT NULL DEFAULT 'draft',
  published_at timestamptz,
  view_count integer NOT NULL DEFAULT 0,
  conversion_count integer NOT NULL DEFAULT 0,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.mkt_referral_programs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  code_prefix text NOT NULL DEFAULT 'REF',
  reward_type text NOT NULL DEFAULT 'credits',
  referrer_reward numeric(12,2) NOT NULL DEFAULT 0,
  referred_reward numeric(12,2) NOT NULL DEFAULT 0,
  min_qualifying_action text,
  active boolean NOT NULL DEFAULT true,
  starts_at timestamptz,
  ends_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.mkt_referrals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  program_id uuid REFERENCES public.mkt_referral_programs(id) ON DELETE SET NULL,
  referrer_user_id uuid NOT NULL,
  referred_user_id uuid,
  referred_email text,
  code text NOT NULL,
  status text NOT NULL DEFAULT 'pending',
  qualified_at timestamptz,
  reward_granted boolean NOT NULL DEFAULT false,
  reward_amount numeric(12,2) NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX mkt_referrals_referrer_idx ON public.mkt_referrals (referrer_user_id);

CREATE TABLE public.mkt_affiliates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  code text UNIQUE NOT NULL,
  company_name text,
  website text,
  commission_rate numeric(5,2) NOT NULL DEFAULT 20,
  status text NOT NULL DEFAULT 'pending',
  payout_method text,
  payout_details jsonb NOT NULL DEFAULT '{}'::jsonb,
  total_clicks integer NOT NULL DEFAULT 0,
  total_signups integer NOT NULL DEFAULT 0,
  total_commission_usd numeric(12,2) NOT NULL DEFAULT 0,
  approved_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id)
);

CREATE TABLE public.mkt_affiliate_commissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  affiliate_id uuid NOT NULL REFERENCES public.mkt_affiliates(id) ON DELETE CASCADE,
  referred_user_id uuid,
  amount_usd numeric(12,2) NOT NULL DEFAULT 0,
  rate numeric(5,2) NOT NULL DEFAULT 0,
  state text NOT NULL DEFAULT 'pending',
  period_month date,
  note text,
  approved_at timestamptz,
  paid_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.mkt_coupon_campaigns (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id uuid REFERENCES public.mkt_campaigns(id) ON DELETE CASCADE,
  code text NOT NULL,
  discount_type text NOT NULL DEFAULT 'percent',
  discount_value numeric(12,2) NOT NULL DEFAULT 0,
  max_redemptions integer,
  redemption_count integer NOT NULL DEFAULT 0,
  starts_at timestamptz,
  ends_at timestamptz,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (code)
);

CREATE TABLE public.mkt_automations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  description text,
  trigger_type text NOT NULL,
  trigger_config jsonb NOT NULL DEFAULT '{}'::jsonb,
  conditions jsonb NOT NULL DEFAULT '[]'::jsonb,
  steps jsonb NOT NULL DEFAULT '[]'::jsonb,
  enabled boolean NOT NULL DEFAULT false,
  last_run_at timestamptz,
  run_count integer NOT NULL DEFAULT 0,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.mkt_automation_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  automation_id uuid NOT NULL REFERENCES public.mkt_automations(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'running',
  trigger_payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  log jsonb NOT NULL DEFAULT '[]'::jsonb,
  error text,
  started_at timestamptz NOT NULL DEFAULT now(),
  finished_at timestamptz
);

-- ============ GRANTS ============
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'crm_companies','crm_contacts','crm_pipelines','crm_pipeline_stages','crm_deals',
    'crm_activities','crm_notes','crm_tasks','crm_automations','crm_automation_runs',
    'mkt_campaigns','mkt_email_templates','mkt_email_broadcasts','mkt_email_recipients',
    'mkt_newsletter_issues','mkt_landing_pages','mkt_referral_programs','mkt_referrals',
    'mkt_affiliates','mkt_affiliate_commissions','mkt_coupon_campaigns','mkt_automations','mkt_automation_runs'
  ] LOOP
    EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON public.%I TO authenticated', t);
    EXECUTE format('GRANT ALL ON public.%I TO service_role', t);
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('CREATE TRIGGER %I BEFORE UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column()', t || '_touch', t);
  END LOOP;
END $$;

GRANT SELECT ON public.mkt_landing_pages TO anon;
GRANT SELECT ON public.mkt_newsletter_issues TO anon;
GRANT SELECT ON public.mkt_referral_programs TO anon;
GRANT SELECT ON public.mkt_coupon_campaigns TO anon;

-- ============ POLICIES ============
-- owner-or-manager CRM tables
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['crm_companies','crm_contacts','crm_deals','crm_activities','crm_notes','crm_tasks'] LOOP
    EXECUTE format($f$CREATE POLICY "staff read %1$s" ON public.%1$I FOR SELECT TO authenticated
      USING (public.crm_is_manager() OR (public.crm_is_staff() AND owner_id = auth.uid()))$f$, t);
    EXECUTE format($f$CREATE POLICY "staff write %1$s" ON public.%1$I FOR ALL TO authenticated
      USING (public.crm_is_manager() OR (public.crm_is_staff() AND owner_id = auth.uid()))
      WITH CHECK (public.crm_is_manager() OR (public.crm_is_staff() AND owner_id = auth.uid()))$f$, t);
  END LOOP;

  FOREACH t IN ARRAY ARRAY['crm_pipelines','crm_pipeline_stages','crm_automations','crm_automation_runs',
    'mkt_campaigns','mkt_email_templates','mkt_email_broadcasts','mkt_email_recipients',
    'mkt_affiliate_commissions','mkt_automations','mkt_automation_runs'] LOOP
    EXECUTE format($f$CREATE POLICY "staff read %1$s" ON public.%1$I FOR SELECT TO authenticated USING (public.crm_is_staff())$f$, t);
    EXECUTE format($f$CREATE POLICY "manager write %1$s" ON public.%1$I FOR ALL TO authenticated
      USING (public.crm_is_manager()) WITH CHECK (public.crm_is_manager())$f$, t);
  END LOOP;
END $$;

-- public-readable marketing surfaces
CREATE POLICY "public read published landing pages" ON public.mkt_landing_pages
  FOR SELECT USING (status = 'published');
CREATE POLICY "manager manage landing pages" ON public.mkt_landing_pages
  FOR ALL TO authenticated USING (public.crm_is_manager()) WITH CHECK (public.crm_is_manager());

CREATE POLICY "public read published issues" ON public.mkt_newsletter_issues
  FOR SELECT USING (status = 'published');
CREATE POLICY "manager manage issues" ON public.mkt_newsletter_issues
  FOR ALL TO authenticated USING (public.crm_is_manager()) WITH CHECK (public.crm_is_manager());

CREATE POLICY "public read active programs" ON public.mkt_referral_programs
  FOR SELECT USING (active = true);
CREATE POLICY "manager manage programs" ON public.mkt_referral_programs
  FOR ALL TO authenticated USING (public.crm_is_manager()) WITH CHECK (public.crm_is_manager());

CREATE POLICY "public read active coupon campaigns" ON public.mkt_coupon_campaigns
  FOR SELECT USING (active = true);
CREATE POLICY "manager manage coupon campaigns" ON public.mkt_coupon_campaigns
  FOR ALL TO authenticated USING (public.crm_is_manager()) WITH CHECK (public.crm_is_manager());

-- referrals: user sees own, managers see all
CREATE POLICY "own referrals read" ON public.mkt_referrals FOR SELECT TO authenticated
  USING (referrer_user_id = auth.uid() OR referred_user_id = auth.uid() OR public.crm_is_manager());
CREATE POLICY "own referrals insert" ON public.mkt_referrals FOR INSERT TO authenticated
  WITH CHECK (referrer_user_id = auth.uid() OR public.crm_is_manager());
CREATE POLICY "manager update referrals" ON public.mkt_referrals FOR UPDATE TO authenticated
  USING (public.crm_is_manager()) WITH CHECK (public.crm_is_manager());
CREATE POLICY "manager delete referrals" ON public.mkt_referrals FOR DELETE TO authenticated
  USING (public.crm_is_manager());

-- affiliates: user manages own profile, managers all
CREATE POLICY "own affiliate read" ON public.mkt_affiliates FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.crm_is_manager());
CREATE POLICY "own affiliate insert" ON public.mkt_affiliates FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid());
CREATE POLICY "own affiliate update" ON public.mkt_affiliates FOR UPDATE TO authenticated
  USING (user_id = auth.uid() OR public.crm_is_manager())
  WITH CHECK (user_id = auth.uid() OR public.crm_is_manager());
CREATE POLICY "manager delete affiliates" ON public.mkt_affiliates FOR DELETE TO authenticated
  USING (public.crm_is_manager());

-- ============ SEED ============
INSERT INTO public.crm_pipelines (name, description, is_default)
VALUES ('Sales pipeline', 'Default DocTools sales pipeline', true);

INSERT INTO public.crm_pipeline_stages (pipeline_id, name, position, win_probability, is_won, is_lost)
SELECT p.id, s.name, s.pos, s.prob, s.won, s.lost
FROM public.crm_pipelines p,
(VALUES
  ('New', 0, 5, false, false),
  ('Qualified', 1, 20, false, false),
  ('Demo', 2, 40, false, false),
  ('Proposal', 3, 60, false, false),
  ('Negotiation', 4, 80, false, false),
  ('Won', 5, 100, true, false),
  ('Lost', 6, 0, false, true)
) AS s(name, pos, prob, won, lost)
WHERE p.is_default = true;

INSERT INTO public.mkt_referral_programs (name, code_prefix, reward_type, referrer_reward, referred_reward, min_qualifying_action)
VALUES ('DocTools referrals', 'DT', 'credits', 100, 50, 'signup');
