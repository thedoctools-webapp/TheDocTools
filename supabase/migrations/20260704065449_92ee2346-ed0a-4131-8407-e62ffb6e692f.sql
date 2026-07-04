
-- ============================================================
-- Phase 3: Business
-- ============================================================

-- Workspace subscriptions (team billing with seats)
CREATE TABLE public.workspace_subscriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  plan_id uuid REFERENCES public.plans(id) ON DELETE SET NULL,
  seat_count integer NOT NULL DEFAULT 1,
  seats_used integer NOT NULL DEFAULT 1,
  status text NOT NULL DEFAULT 'active',
  provider text,
  provider_subscription_id text,
  current_period_start timestamptz,
  current_period_end timestamptz,
  cancel_at_period_end boolean NOT NULL DEFAULT false,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (workspace_id)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.workspace_subscriptions TO authenticated;
GRANT ALL ON public.workspace_subscriptions TO service_role;
ALTER TABLE public.workspace_subscriptions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Members can view workspace subscription"
  ON public.workspace_subscriptions FOR SELECT TO authenticated
  USING (public.is_workspace_member(workspace_id, auth.uid()));
CREATE POLICY "Owners manage workspace subscription"
  ON public.workspace_subscriptions FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM public.workspace_members wm
    WHERE wm.workspace_id = workspace_subscriptions.workspace_id
      AND wm.user_id = auth.uid()
      AND wm.role IN ('owner','admin')
      AND wm.status = 'active'))
  WITH CHECK (EXISTS (SELECT 1 FROM public.workspace_members wm
    WHERE wm.workspace_id = workspace_subscriptions.workspace_id
      AND wm.user_id = auth.uid()
      AND wm.role IN ('owner','admin')
      AND wm.status = 'active'));
CREATE INDEX idx_workspace_subs_workspace ON public.workspace_subscriptions(workspace_id);
CREATE TRIGGER trg_ws_subs_updated BEFORE UPDATE ON public.workspace_subscriptions
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- SSO configuration
CREATE TABLE public.sso_configurations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  provider text NOT NULL,
  domain text,
  entity_id text,
  acs_url text,
  metadata_url text,
  certificate text,
  is_active boolean NOT NULL DEFAULT false,
  config jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.sso_configurations TO authenticated;
GRANT ALL ON public.sso_configurations TO service_role;
ALTER TABLE public.sso_configurations ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Owners manage sso"
  ON public.sso_configurations FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM public.workspace_members wm
    WHERE wm.workspace_id = sso_configurations.workspace_id
      AND wm.user_id = auth.uid()
      AND wm.role IN ('owner','admin')
      AND wm.status = 'active'))
  WITH CHECK (EXISTS (SELECT 1 FROM public.workspace_members wm
    WHERE wm.workspace_id = sso_configurations.workspace_id
      AND wm.user_id = auth.uid()
      AND wm.role IN ('owner','admin')
      AND wm.status = 'active'));
CREATE INDEX idx_sso_workspace ON public.sso_configurations(workspace_id);
CREATE TRIGGER trg_sso_updated BEFORE UPDATE ON public.sso_configurations
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Enterprise sales quotes
CREATE TABLE public.enterprise_quotes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_name text NOT NULL,
  contact_name text,
  contact_email text NOT NULL,
  seats integer,
  custom_features jsonb NOT NULL DEFAULT '[]'::jsonb,
  notes text,
  status text NOT NULL DEFAULT 'new',
  quoted_price_cents integer,
  quoted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.enterprise_quotes TO authenticated;
GRANT ALL ON public.enterprise_quotes TO service_role;
ALTER TABLE public.enterprise_quotes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins manage quotes"
  ON public.enterprise_quotes FOR ALL TO authenticated
  USING (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'super_admin'))
  WITH CHECK (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'super_admin'));
CREATE TRIGGER trg_quotes_updated BEFORE UPDATE ON public.enterprise_quotes
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Outbound webhooks
CREATE TABLE public.webhooks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  url text NOT NULL,
  description text,
  events text[] NOT NULL DEFAULT '{}',
  secret text NOT NULL,
  is_active boolean NOT NULL DEFAULT true,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.webhooks TO authenticated;
GRANT ALL ON public.webhooks TO service_role;
ALTER TABLE public.webhooks ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Owners manage webhooks"
  ON public.webhooks FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM public.workspace_members wm
    WHERE wm.workspace_id = webhooks.workspace_id
      AND wm.user_id = auth.uid()
      AND wm.role IN ('owner','admin')
      AND wm.status = 'active'))
  WITH CHECK (EXISTS (SELECT 1 FROM public.workspace_members wm
    WHERE wm.workspace_id = webhooks.workspace_id
      AND wm.user_id = auth.uid()
      AND wm.role IN ('owner','admin')
      AND wm.status = 'active'));
CREATE INDEX idx_webhooks_workspace ON public.webhooks(workspace_id);
CREATE TRIGGER trg_webhooks_updated BEFORE UPDATE ON public.webhooks
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Webhook deliveries
CREATE TABLE public.webhook_deliveries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  webhook_id uuid NOT NULL REFERENCES public.webhooks(id) ON DELETE CASCADE,
  event text NOT NULL,
  payload jsonb NOT NULL,
  response_status integer,
  response_body text,
  attempts integer NOT NULL DEFAULT 0,
  delivered_at timestamptz,
  next_retry_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.webhook_deliveries TO authenticated;
GRANT ALL ON public.webhook_deliveries TO service_role;
ALTER TABLE public.webhook_deliveries ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Owners view deliveries"
  ON public.webhook_deliveries FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.webhooks w
    JOIN public.workspace_members wm ON wm.workspace_id = w.workspace_id
    WHERE w.id = webhook_deliveries.webhook_id
      AND wm.user_id = auth.uid()
      AND wm.role IN ('owner','admin')
      AND wm.status = 'active'));
CREATE INDEX idx_webhook_deliveries_webhook ON public.webhook_deliveries(webhook_id, created_at DESC);

-- Marketplace listings
CREATE TABLE public.marketplace_listings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  name text NOT NULL,
  description text,
  developer_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  category text,
  price_cents integer NOT NULL DEFAULT 0,
  currency text NOT NULL DEFAULT 'USD',
  status text NOT NULL DEFAULT 'draft',
  thumbnail text,
  tags text[] NOT NULL DEFAULT '{}',
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.marketplace_listings TO authenticated;
GRANT SELECT ON public.marketplace_listings TO anon;
GRANT ALL ON public.marketplace_listings TO service_role;
ALTER TABLE public.marketplace_listings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone views published listings"
  ON public.marketplace_listings FOR SELECT
  USING (status = 'published' OR developer_id = auth.uid()
    OR public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'super_admin'));
CREATE POLICY "Developer manages own listings"
  ON public.marketplace_listings FOR ALL TO authenticated
  USING (developer_id = auth.uid())
  WITH CHECK (developer_id = auth.uid());
CREATE INDEX idx_listings_developer ON public.marketplace_listings(developer_id);
CREATE INDEX idx_listings_status ON public.marketplace_listings(status);
CREATE TRIGGER trg_listings_updated BEFORE UPDATE ON public.marketplace_listings
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Listing versions
CREATE TABLE public.listing_versions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  listing_id uuid NOT NULL REFERENCES public.marketplace_listings(id) ON DELETE CASCADE,
  version text NOT NULL,
  changelog text,
  manifest jsonb NOT NULL DEFAULT '{}'::jsonb,
  status text NOT NULL DEFAULT 'draft',
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (listing_id, version)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.listing_versions TO authenticated;
GRANT SELECT ON public.listing_versions TO anon;
GRANT ALL ON public.listing_versions TO service_role;
ALTER TABLE public.listing_versions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "View published listing versions"
  ON public.listing_versions FOR SELECT
  USING (EXISTS (SELECT 1 FROM public.marketplace_listings ml
    WHERE ml.id = listing_versions.listing_id
      AND (ml.status = 'published' OR ml.developer_id = auth.uid())));
CREATE POLICY "Developer manages versions"
  ON public.listing_versions FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM public.marketplace_listings ml
    WHERE ml.id = listing_versions.listing_id AND ml.developer_id = auth.uid()))
  WITH CHECK (EXISTS (SELECT 1 FROM public.marketplace_listings ml
    WHERE ml.id = listing_versions.listing_id AND ml.developer_id = auth.uid()));

-- Listing reviews
CREATE TABLE public.listing_reviews (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  listing_id uuid NOT NULL REFERENCES public.marketplace_listings(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  rating integer NOT NULL CHECK (rating BETWEEN 1 AND 5),
  review text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (listing_id, user_id)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.listing_reviews TO authenticated;
GRANT ALL ON public.listing_reviews TO service_role;
ALTER TABLE public.listing_reviews ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Owner/mod view reviews"
  ON public.listing_reviews FOR SELECT TO authenticated
  USING (user_id = auth.uid()
    OR public.has_role(auth.uid(),'moderator')
    OR public.has_role(auth.uid(),'admin')
    OR public.has_role(auth.uid(),'super_admin'));
CREATE POLICY "User manages own review"
  ON public.listing_reviews FOR ALL TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

CREATE OR REPLACE VIEW public.listing_review_stats
WITH (security_invoker = true) AS
SELECT listing_id,
       count(*)::int AS review_count,
       round(avg(rating)::numeric, 2) AS avg_rating
FROM public.listing_reviews GROUP BY listing_id;
GRANT SELECT ON public.listing_review_stats TO anon, authenticated;

-- Listing installs
CREATE TABLE public.listing_installs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  listing_id uuid NOT NULL REFERENCES public.marketplace_listings(id) ON DELETE CASCADE,
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  version text,
  installed_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  installed_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (listing_id, workspace_id)
);
GRANT SELECT, INSERT, DELETE ON public.listing_installs TO authenticated;
GRANT ALL ON public.listing_installs TO service_role;
ALTER TABLE public.listing_installs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Workspace members view installs"
  ON public.listing_installs FOR SELECT TO authenticated
  USING (public.is_workspace_member(workspace_id, auth.uid()));
CREATE POLICY "Workspace admins install"
  ON public.listing_installs FOR INSERT TO authenticated
  WITH CHECK (EXISTS (SELECT 1 FROM public.workspace_members wm
    WHERE wm.workspace_id = listing_installs.workspace_id
      AND wm.user_id = auth.uid()
      AND wm.role IN ('owner','admin')
      AND wm.status = 'active'));
CREATE POLICY "Workspace admins uninstall"
  ON public.listing_installs FOR DELETE TO authenticated
  USING (EXISTS (SELECT 1 FROM public.workspace_members wm
    WHERE wm.workspace_id = listing_installs.workspace_id
      AND wm.user_id = auth.uid()
      AND wm.role IN ('owner','admin')
      AND wm.status = 'active'));

-- Developer payouts
CREATE TABLE public.developer_payouts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  developer_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  amount_cents integer NOT NULL,
  currency text NOT NULL DEFAULT 'USD',
  period_start date NOT NULL,
  period_end date NOT NULL,
  status text NOT NULL DEFAULT 'pending',
  provider text,
  provider_payout_id text,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.developer_payouts TO authenticated;
GRANT ALL ON public.developer_payouts TO service_role;
ALTER TABLE public.developer_payouts ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Developer views own payouts"
  ON public.developer_payouts FOR SELECT TO authenticated
  USING (developer_id = auth.uid()
    OR public.has_role(auth.uid(),'admin')
    OR public.has_role(auth.uid(),'super_admin'));
CREATE TRIGGER trg_payouts_updated BEFORE UPDATE ON public.developer_payouts
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Audit log cold storage index
CREATE TABLE public.audit_log_archives (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  period_start timestamptz NOT NULL,
  period_end timestamptz NOT NULL,
  storage_path text NOT NULL,
  record_count integer NOT NULL DEFAULT 0,
  size_bytes bigint,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.audit_log_archives TO authenticated;
GRANT ALL ON public.audit_log_archives TO service_role;
ALTER TABLE public.audit_log_archives ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins view archives"
  ON public.audit_log_archives FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'super_admin'));
