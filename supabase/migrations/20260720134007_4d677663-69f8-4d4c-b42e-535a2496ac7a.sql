
CREATE OR REPLACE FUNCTION public.get_my_oauth_events(_limit int DEFAULT 100)
RETURNS TABLE(id uuid, action text, entity_type text, entity_id text, diff jsonb, created_at timestamptz)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT id, action, entity_type, entity_id::text, diff, created_at
  FROM public.audit_logs
  WHERE actor_id = auth.uid()
    AND (entity_type LIKE 'oauth%' OR action LIKE 'oauth.%')
  ORDER BY created_at DESC
  LIMIT LEAST(GREATEST(_limit, 1), 500);
$$;

GRANT EXECUTE ON FUNCTION public.get_my_oauth_events(int) TO authenticated;

CREATE INDEX IF NOT EXISTS idx_audit_logs_actor_oauth
  ON public.audit_logs (actor_id, created_at DESC)
  WHERE entity_type LIKE 'oauth%';
