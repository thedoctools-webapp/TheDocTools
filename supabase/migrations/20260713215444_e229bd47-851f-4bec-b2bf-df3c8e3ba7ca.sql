
ALTER TABLE public.webhooks
  ADD COLUMN IF NOT EXISTS digest_mode text NOT NULL DEFAULT 'immediate'
    CHECK (digest_mode IN ('immediate','hourly','daily')),
  ADD COLUMN IF NOT EXISTS digest_topics text[] NOT NULL DEFAULT ARRAY[]::text[];

CREATE TABLE IF NOT EXISTS public.webhook_pending_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  webhook_id uuid NOT NULL REFERENCES public.webhooks(id) ON DELETE CASCADE,
  event text NOT NULL,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_webhook_pending_events_hook ON public.webhook_pending_events(webhook_id, created_at);

GRANT ALL ON public.webhook_pending_events TO service_role;
ALTER TABLE public.webhook_pending_events ENABLE ROW LEVEL SECURITY;
-- No public policies. Service role only; org admins read digests via webhook_deliveries.

-- Fan-out: stage digested topics, otherwise insert delivery.
CREATE OR REPLACE FUNCTION public.enqueue_webhook_deliveries_from_outbox(_limit integer DEFAULT 50)
 RETURNS TABLE(processed integer, deliveries_queued integer)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_event    public.outbox_events%ROWTYPE;
  v_hook     public.webhooks%ROWTYPE;
  v_queued   integer := 0;
  v_seen     integer := 0;
  v_digested boolean;
BEGIN
  FOR v_event IN
    SELECT * FROM public.outbox_events
     WHERE status = 'pending' AND next_attempt_at <= now()
     ORDER BY next_attempt_at
     FOR UPDATE SKIP LOCKED
     LIMIT _limit
  LOOP
    v_seen := v_seen + 1;
    UPDATE public.outbox_events SET status = 'in_flight', attempts = attempts + 1 WHERE id = v_event.id;

    BEGIN
      FOR v_hook IN
        SELECT * FROM public.webhooks
         WHERE is_active = true
           AND v_event.topic = ANY (events)
           AND (
             (v_event.workspace_id IS NOT NULL AND workspace_id = v_event.workspace_id)
             OR (v_event.org_id IS NOT NULL AND org_id = v_event.org_id)
             OR (v_event.workspace_id IS NULL AND v_event.org_id IS NULL)
           )
      LOOP
        v_digested := v_hook.digest_mode <> 'immediate'
                      AND (array_length(v_hook.digest_topics, 1) IS NULL
                           OR v_event.topic = ANY (v_hook.digest_topics));
        IF v_digested THEN
          INSERT INTO public.webhook_pending_events(webhook_id, event, payload)
          VALUES (v_hook.id, v_event.topic, v_event.payload);
        ELSE
          INSERT INTO public.webhook_deliveries(webhook_id, event, payload, status)
          VALUES (v_hook.id, v_event.topic, v_event.payload, 'pending');
        END IF;
        v_queued := v_queued + 1;
      END LOOP;

      UPDATE public.outbox_events
         SET status = 'dispatched', dispatched_at = now(), last_error = NULL
       WHERE id = v_event.id;
    EXCEPTION WHEN OTHERS THEN
      IF v_event.attempts + 1 >= v_event.max_attempts THEN
        UPDATE public.outbox_events SET status = 'failed', last_error = LEFT(SQLERRM, 2048) WHERE id = v_event.id;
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
$function$;

-- Flush: for each webhook with pending events older than its window, roll up into one delivery.
CREATE OR REPLACE FUNCTION public.flush_webhook_digests()
RETURNS TABLE(flushed integer, events_bundled integer)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_hook   record;
  v_window interval;
  v_ids    uuid[];
  v_events jsonb;
  v_count  integer;
  v_flushed integer := 0;
  v_bundled integer := 0;
BEGIN
  FOR v_hook IN
    SELECT w.id, w.digest_mode
      FROM public.webhooks w
     WHERE w.is_active = true
       AND w.digest_mode <> 'immediate'
       AND EXISTS (SELECT 1 FROM public.webhook_pending_events p WHERE p.webhook_id = w.id)
  LOOP
    v_window := CASE v_hook.digest_mode WHEN 'hourly' THEN interval '1 hour' ELSE interval '1 day' END;

    -- Only flush if the oldest pending event is at least one window old.
    IF NOT EXISTS (
      SELECT 1 FROM public.webhook_pending_events
       WHERE webhook_id = v_hook.id AND created_at <= now() - v_window
    ) THEN
      CONTINUE;
    END IF;

    SELECT array_agg(id),
           jsonb_agg(jsonb_build_object('event', event, 'payload', payload, 'at', created_at)),
           count(*)
      INTO v_ids, v_events, v_count
      FROM public.webhook_pending_events
     WHERE webhook_id = v_hook.id;

    INSERT INTO public.webhook_deliveries(webhook_id, event, payload, status)
    VALUES (
      v_hook.id,
      'digest.' || v_hook.digest_mode,
      jsonb_build_object('digest', true, 'window', v_hook.digest_mode, 'count', v_count, 'events', v_events),
      'pending'
    );

    DELETE FROM public.webhook_pending_events WHERE id = ANY(v_ids);
    v_flushed := v_flushed + 1;
    v_bundled := v_bundled + v_count;
  END LOOP;

  flushed := v_flushed;
  events_bundled := v_bundled;
  RETURN NEXT;
END;
$$;

GRANT EXECUTE ON FUNCTION public.flush_webhook_digests() TO service_role;
