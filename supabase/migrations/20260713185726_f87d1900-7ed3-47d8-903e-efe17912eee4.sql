-- 1. Extend outbox_events with workspace scoping for webhook fanout.
ALTER TABLE public.outbox_events
  ADD COLUMN IF NOT EXISTS workspace_id uuid;

CREATE INDEX IF NOT EXISTS idx_outbox_workspace
  ON public.outbox_events(workspace_id)
  WHERE workspace_id IS NOT NULL;

-- 2. Outbox → webhook_deliveries fanout worker.
CREATE OR REPLACE FUNCTION public.enqueue_webhook_deliveries_from_outbox(_limit integer DEFAULT 50)
RETURNS TABLE(processed integer, deliveries_queued integer)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_event    public.outbox_events%ROWTYPE;
  v_hook     public.webhooks%ROWTYPE;
  v_queued   integer := 0;
  v_seen     integer := 0;
BEGIN
  FOR v_event IN
    SELECT *
      FROM public.outbox_events
     WHERE status = 'pending'
       AND next_attempt_at <= now()
     ORDER BY next_attempt_at
     FOR UPDATE SKIP LOCKED
     LIMIT _limit
  LOOP
    v_seen := v_seen + 1;

    -- Mark in_flight so a parallel worker cannot pick it up.
    UPDATE public.outbox_events
       SET status = 'in_flight', attempts = attempts + 1
     WHERE id = v_event.id;

    BEGIN
      FOR v_hook IN
        SELECT *
          FROM public.webhooks
         WHERE is_active = true
           AND (v_event.workspace_id IS NULL OR workspace_id = v_event.workspace_id)
           AND v_event.topic = ANY (events)
      LOOP
        INSERT INTO public.webhook_deliveries(webhook_id, event, payload, status)
        VALUES (v_hook.id, v_event.topic, v_event.payload, 'pending');
        v_queued := v_queued + 1;
      END LOOP;

      UPDATE public.outbox_events
         SET status = 'dispatched',
             dispatched_at = now(),
             last_error = NULL
       WHERE id = v_event.id;
    EXCEPTION WHEN OTHERS THEN
      -- Retry with exp backoff, cap at max_attempts.
      IF v_event.attempts + 1 >= v_event.max_attempts THEN
        UPDATE public.outbox_events
           SET status = 'failed',
               last_error = LEFT(SQLERRM, 2048)
         WHERE id = v_event.id;
      ELSE
        UPDATE public.outbox_events
           SET status = 'pending',
               last_error = LEFT(SQLERRM, 2048),
               next_attempt_at = now() + make_interval(secs => LEAST(3600, POWER(2, v_event.attempts)::int * 30))
         WHERE id = v_event.id;
      END IF;
    END;
  END LOOP;

  processed := v_seen;
  deliveries_queued := v_queued;
  RETURN NEXT;
END;
$$;

REVOKE ALL ON FUNCTION public.enqueue_webhook_deliveries_from_outbox(integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.enqueue_webhook_deliveries_from_outbox(integer) TO service_role;

-- 3. Evidence trail: audit every terminal webhook delivery outcome.
CREATE OR REPLACE FUNCTION public.record_webhook_delivery_evidence()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_hook_url text;
  v_workspace uuid;
BEGIN
  IF NEW.status NOT IN ('success', 'dead_letter') THEN
    RETURN NEW;
  END IF;
  IF OLD.status = NEW.status THEN
    RETURN NEW;
  END IF;

  SELECT url, workspace_id INTO v_hook_url, v_workspace
    FROM public.webhooks
   WHERE id = NEW.webhook_id;

  INSERT INTO public.evidence_artifacts(control_id, artifact_type, summary, payload, is_public)
  VALUES (
    'webhook.delivery',
    CASE WHEN NEW.status = 'success' THEN 'delivery.success' ELSE 'delivery.dead_letter' END,
    format('webhook %s | event=%s | status=%s | attempts=%s',
           NEW.webhook_id, NEW.event, NEW.status, NEW.attempts),
    jsonb_build_object(
      'delivery_id',    NEW.id,
      'webhook_id',     NEW.webhook_id,
      'workspace_id',   v_workspace,
      'target_url',     v_hook_url,
      'event',          NEW.event,
      'attempts',       NEW.attempts,
      'response_status', NEW.response_status,
      'delivered_at',   NEW.delivered_at,
      'last_error',     NEW.last_error
    ),
    false
  );
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.record_webhook_delivery_evidence() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.record_webhook_delivery_evidence() TO service_role;

DROP TRIGGER IF EXISTS webhook_delivery_evidence_trg ON public.webhook_deliveries;
CREATE TRIGGER webhook_delivery_evidence_trg
AFTER UPDATE ON public.webhook_deliveries
FOR EACH ROW
WHEN (OLD.status IS DISTINCT FROM NEW.status)
EXECUTE FUNCTION public.record_webhook_delivery_evidence();