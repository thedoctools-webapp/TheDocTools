
CREATE TABLE IF NOT EXISTS public.execution_admin_overrides (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  scope_type TEXT NOT NULL CHECK (scope_type IN ('user','tenant','tool')),
  scope_id TEXT NOT NULL,
  override_type TEXT NOT NULL CHECK (override_type IN ('quota_bypass','rate_limit_bypass','quota_multiplier')),
  multiplier NUMERIC DEFAULT 1,
  reason TEXT,
  granted_by UUID REFERENCES auth.users(id),
  expires_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT ON public.execution_admin_overrides TO authenticated;
GRANT ALL ON public.execution_admin_overrides TO service_role;
ALTER TABLE public.execution_admin_overrides ENABLE ROW LEVEL SECURITY;
CREATE POLICY "admins manage overrides" ON public.execution_admin_overrides
  FOR ALL USING (public.has_role(auth.uid(),'admin'::app_role))
  WITH CHECK (public.has_role(auth.uid(),'admin'::app_role));
CREATE POLICY "users read own overrides" ON public.execution_admin_overrides
  FOR SELECT USING (scope_type='user' AND scope_id=auth.uid()::text);
CREATE INDEX IF NOT EXISTS idx_exec_overrides_scope ON public.execution_admin_overrides(scope_type, scope_id, override_type);

CREATE OR REPLACE FUNCTION public.check_and_consume_execution_quota(
  _user_id UUID, _tenant_id UUID, _tool_slug TEXT,
  _cost INT DEFAULT 1, _monthly_limit INT DEFAULT NULL
) RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_used INT := 0;
  v_month DATE := date_trunc('month', now())::date;
  v_day DATE := current_date;
  v_bypass BOOLEAN := false;
  v_mult NUMERIC := 1;
  v_limit INT;
BEGIN
  SELECT EXISTS(
    SELECT 1 FROM public.execution_admin_overrides
    WHERE (expires_at IS NULL OR expires_at > now())
      AND override_type = 'quota_bypass'
      AND ((scope_type='user' AND scope_id=_user_id::text)
        OR (scope_type='tenant' AND scope_id=COALESCE(_tenant_id::text,''))
        OR (scope_type='tool' AND scope_id=_tool_slug))
  ) INTO v_bypass;

  IF v_bypass THEN
    INSERT INTO public.execution_quota_usage(user_id, tenant_id, tool_slug, period_day, period_month, executions_count)
    VALUES (_user_id, _tenant_id, _tool_slug, v_day, v_month, _cost)
    ON CONFLICT (user_id, tool_slug, period_day) DO UPDATE
      SET executions_count = public.execution_quota_usage.executions_count + _cost, updated_at = now();
    RETURN jsonb_build_object('allowed', true, 'bypass', true);
  END IF;

  SELECT COALESCE(MAX(multiplier),1) INTO v_mult
  FROM public.execution_admin_overrides
  WHERE override_type='quota_multiplier'
    AND (expires_at IS NULL OR expires_at > now())
    AND ((scope_type='user' AND scope_id=_user_id::text)
      OR (scope_type='tenant' AND scope_id=COALESCE(_tenant_id::text,'')));

  v_limit := (COALESCE(_monthly_limit, 10000) * v_mult)::INT;

  SELECT COALESCE(SUM(executions_count),0) INTO v_used
  FROM public.execution_quota_usage
  WHERE user_id=_user_id AND tool_slug=_tool_slug AND period_month=v_month;

  IF v_used + _cost > v_limit THEN
    RETURN jsonb_build_object('allowed', false, 'used', v_used, 'limit', v_limit);
  END IF;

  INSERT INTO public.execution_quota_usage(user_id, tenant_id, tool_slug, period_day, period_month, executions_count)
  VALUES (_user_id, _tenant_id, _tool_slug, v_day, v_month, _cost)
  ON CONFLICT (user_id, tool_slug, period_day) DO UPDATE
    SET executions_count = public.execution_quota_usage.executions_count + _cost, updated_at = now();

  RETURN jsonb_build_object('allowed', true, 'used', v_used + _cost, 'limit', v_limit);
END;
$$;
REVOKE ALL ON FUNCTION public.check_and_consume_execution_quota FROM public;
GRANT EXECUTE ON FUNCTION public.check_and_consume_execution_quota TO service_role;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_indexes WHERE indexname='uq_exec_quota_usage_day') THEN
    CREATE UNIQUE INDEX uq_exec_quota_usage_day ON public.execution_quota_usage(user_id, tool_slug, period_day);
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname='execution_result_cache_cache_key_key') THEN
    ALTER TABLE public.execution_result_cache ADD CONSTRAINT execution_result_cache_cache_key_key UNIQUE (cache_key);
  END IF;
END $$;

CREATE OR REPLACE FUNCTION public.execution_cache_get(_cache_key TEXT)
RETURNS TABLE (result JSONB, result_ref TEXT, expires_at TIMESTAMPTZ)
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
  RETURN QUERY
  UPDATE public.execution_result_cache
     SET hits = hits + 1, updated_at = now()
   WHERE cache_key = _cache_key
     AND (expires_at IS NULL OR expires_at > now())
  RETURNING execution_result_cache.result, execution_result_cache.result_ref, execution_result_cache.expires_at;
END;
$$;
GRANT EXECUTE ON FUNCTION public.execution_cache_get TO service_role;

CREATE OR REPLACE FUNCTION public.execution_cache_put(
  _cache_key TEXT, _tool_slug TEXT, _tool_version TEXT,
  _input_hash TEXT, _params_hash TEXT, _tenant_id UUID,
  _result JSONB, _result_ref TEXT, _ttl_seconds INT DEFAULT 3600
) RETURNS VOID
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
  INSERT INTO public.execution_result_cache
    (cache_key, tool_slug, tool_version, input_hash, params_hash, tenant_id, result, result_ref, expires_at)
  VALUES
    (_cache_key, _tool_slug, _tool_version, _input_hash, _params_hash, _tenant_id, _result, _result_ref,
     now() + make_interval(secs => _ttl_seconds))
  ON CONFLICT (cache_key) DO UPDATE
    SET result = EXCLUDED.result, result_ref = EXCLUDED.result_ref,
        expires_at = EXCLUDED.expires_at, updated_at = now();
END;
$$;
GRANT EXECUTE ON FUNCTION public.execution_cache_put TO service_role;

DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM pg_extension WHERE extname='pg_cron') THEN
    BEGIN PERFORM cron.unschedule('execution-cache-cleanup'); EXCEPTION WHEN OTHERS THEN NULL; END;
    PERFORM cron.schedule(
      'execution-cache-cleanup', '17 * * * *',
      $CRON$ DELETE FROM public.execution_result_cache WHERE expires_at IS NOT NULL AND expires_at < now(); $CRON$
    );
  END IF;
END $$;

CREATE OR REPLACE FUNCTION public.emit_execution_outbox_event()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE v_topic TEXT;
BEGIN
  IF TG_OP='INSERT' THEN
    v_topic := 'execution.' || NEW.status;
  ELSIF TG_OP='UPDATE' AND OLD.status IS DISTINCT FROM NEW.status THEN
    v_topic := 'execution.' || NEW.status;
  ELSE RETURN NEW;
  END IF;

  INSERT INTO public.outbox_events (topic, aggregate_type, aggregate_id, payload, workspace_id, status, schema_version)
  VALUES (
    v_topic, 'tool_execution', NEW.id::text,
    jsonb_build_object(
      'execution_id', NEW.id, 'tool_slug', NEW.tool_slug, 'tool_version', NEW.tool_version,
      'status', NEW.status, 'user_id', NEW.user_id, 'tenant_id', NEW.tenant_id,
      'correlation_id', NEW.correlation_id, 'result_ref', NEW.result_ref,
      'error', NEW.error, 'attempt', NEW.attempt, 'occurred_at', now()
    ),
    NEW.tenant_id, 'pending', 1
  );
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_exec_outbox_ins ON public.tool_executions;
DROP TRIGGER IF EXISTS trg_exec_outbox_upd ON public.tool_executions;
CREATE TRIGGER trg_exec_outbox_ins AFTER INSERT ON public.tool_executions
  FOR EACH ROW EXECUTE FUNCTION public.emit_execution_outbox_event();
CREATE TRIGGER trg_exec_outbox_upd AFTER UPDATE OF status ON public.tool_executions
  FOR EACH ROW EXECUTE FUNCTION public.emit_execution_outbox_event();

INSERT INTO public.event_catalog (event_name, description, version, status, producer)
VALUES
  ('execution.queued','Tool execution accepted and queued',1,'active','execution-engine'),
  ('execution.running','Worker started processing execution',1,'active','execution-engine'),
  ('execution.succeeded','Execution completed successfully',1,'active','execution-engine'),
  ('execution.failed','Execution failed and may retry',1,'active','execution-engine'),
  ('execution.canceled','Execution canceled by user or admin',1,'active','execution-engine'),
  ('execution.dead_lettered','Execution exhausted retries',1,'active','execution-engine'),
  ('execution.timed_out','Execution exceeded max duration',1,'active','execution-engine')
ON CONFLICT (event_name, version) DO NOTHING;
