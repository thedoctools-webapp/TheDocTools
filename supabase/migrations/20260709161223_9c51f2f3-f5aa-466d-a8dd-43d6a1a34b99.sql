
CREATE OR REPLACE FUNCTION public.current_tenant_id()
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(
    NULLIF(current_setting('request.jwt.claim.tenant_id', true), '')::uuid,
    (SELECT id FROM public.tenants WHERE slug = 'doctools' LIMIT 1)
  )
$$;

GRANT EXECUTE ON FUNCTION public.current_tenant_id() TO anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.is_same_tenant(_tenant_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT _tenant_id IS NULL OR _tenant_id = public.current_tenant_id()
$$;

GRANT EXECUTE ON FUNCTION public.is_same_tenant(uuid) TO anon, authenticated, service_role;

CREATE POLICY "Admins read audit archives"
ON storage.objects FOR SELECT
TO authenticated
USING (
  bucket_id = 'audit-archives'
  AND public.has_role(auth.uid(), 'admin'::app_role)
);

CREATE POLICY "Service role writes audit archives"
ON storage.objects FOR INSERT
TO service_role
WITH CHECK (bucket_id = 'audit-archives');
