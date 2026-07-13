
ALTER TABLE public.webhooks ADD COLUMN IF NOT EXISTS org_id uuid REFERENCES public.orgs(id) ON DELETE CASCADE;
ALTER TABLE public.outbox_events ADD COLUMN IF NOT EXISTS org_id uuid REFERENCES public.orgs(id) ON DELETE CASCADE;
CREATE INDEX IF NOT EXISTS idx_webhooks_org ON public.webhooks(org_id) WHERE org_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_outbox_events_org ON public.outbox_events(org_id) WHERE org_id IS NOT NULL;

-- Org admins can manage org-scoped webhooks
CREATE POLICY "Org admins manage org webhooks" ON public.webhooks
  FOR ALL TO authenticated
  USING (org_id IS NOT NULL AND public.is_org_admin(auth.uid(), org_id))
  WITH CHECK (org_id IS NOT NULL AND public.is_org_admin(auth.uid(), org_id));

CREATE POLICY "Org admins view org deliveries" ON public.webhook_deliveries
  FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.webhooks w
    WHERE w.id = webhook_deliveries.webhook_id
      AND w.org_id IS NOT NULL
      AND public.is_org_admin(auth.uid(), w.org_id)
  ));

-- Update fanout to match by org_id OR workspace_id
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
BEGIN
  FOR v_event IN
    SELECT * FROM public.outbox_events
     WHERE status = 'pending' AND next_attempt_at <= now()
     ORDER BY next_attempt_at
     FOR UPDATE SKIP LOCKED
     LIMIT _limit
  LOOP
    v_seen := v_seen + 1;
    UPDATE public.outbox_events
       SET status = 'in_flight', attempts = attempts + 1
     WHERE id = v_event.id;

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
        INSERT INTO public.webhook_deliveries(webhook_id, event, payload, status)
        VALUES (v_hook.id, v_event.topic, v_event.payload, 'pending');
        v_queued := v_queued + 1;
      END LOOP;

      UPDATE public.outbox_events
         SET status = 'dispatched', dispatched_at = now(), last_error = NULL
       WHERE id = v_event.id;
    EXCEPTION WHEN OTHERS THEN
      IF v_event.attempts + 1 >= v_event.max_attempts THEN
        UPDATE public.outbox_events
           SET status = 'failed', last_error = LEFT(SQLERRM, 2048)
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
$function$;

-- Helper for admin dashboard: replay a delivery (create a new pending row)
CREATE OR REPLACE FUNCTION public.replay_webhook_delivery(_delivery_id uuid)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_new_id uuid;
  v_hook_org uuid;
BEGIN
  SELECT w.org_id INTO v_hook_org
    FROM public.webhook_deliveries d
    JOIN public.webhooks w ON w.id = d.webhook_id
   WHERE d.id = _delivery_id;
  IF v_hook_org IS NULL OR NOT public.is_org_admin(auth.uid(), v_hook_org) THEN
    RAISE EXCEPTION 'forbidden';
  END IF;
  INSERT INTO public.webhook_deliveries(webhook_id, event, payload, status)
  SELECT webhook_id, event, payload, 'pending' FROM public.webhook_deliveries WHERE id = _delivery_id
  RETURNING id INTO v_new_id;
  RETURN v_new_id;
END;
$$;

GRANT EXECUTE ON FUNCTION public.replay_webhook_delivery(uuid) TO authenticated;
