
-- 1. audit_logs: remove client insert policy; only service_role/definer functions may insert
DROP POLICY IF EXISTS "Authenticated users insert their own audit rows" ON public.audit_logs;
REVOKE INSERT ON public.audit_logs FROM authenticated, anon;

-- 2. coupons: restrict "read active coupons" to authenticated users only
DROP POLICY IF EXISTS "public read active coupons" ON public.coupons;
CREATE POLICY "authenticated read active coupons" ON public.coupons
  FOR SELECT TO authenticated
  USING (
    ((is_active = true) AND ((valid_from IS NULL) OR (valid_from <= now())) AND ((valid_until IS NULL) OR (valid_until >= now())))
    OR has_role(auth.uid(), 'admin'::app_role)
    OR has_role(auth.uid(), 'super_admin'::app_role)
  );
REVOKE SELECT ON public.coupons FROM anon;

-- 3. tenant_domains: hide verification_token from anon via column-level privileges
REVOKE SELECT ON public.tenant_domains FROM anon;
GRANT SELECT (id, tenant_id, domain, is_primary, is_verified, created_at, updated_at) ON public.tenant_domains TO anon;

-- 4. tenants: hide contact_email and metadata from anon via column-level privileges
REVOKE SELECT ON public.tenants FROM anon;
GRANT SELECT (id, slug, name, plan, status, created_at, updated_at) ON public.tenants TO anon;
