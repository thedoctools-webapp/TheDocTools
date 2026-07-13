-- Phase 6: replay a webhook delivery (admin-triggered).
-- Resets a delivery back to pending so the delivery worker will pick it up
-- on the next run. Records an evidence artifact for compliance trail.
CREATE OR REPLACE FUNCTION public.replay_webhook_delivery(_id uuid, _actor uuid DEFAULT NULL)
RETURNS public.webhook_deliveries
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_row public.webhook_deliveries%ROWTYPE;
BEGIN
  UPDATE public.webhook_deliveries
     SET status          = 'pending',
         attempts        = 0,
         next_retry_at   = now(),
         last_error      = NULL,
         response_status = NULL,
         response_body   = NULL,
         delivered_at    = NULL
   WHERE id = _id
     AND status IN ('success','failed','dead_letter','pending')
  RETURNING * INTO v_row;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'webhook delivery % not found or not replayable', _id
      USING ERRCODE = 'no_data_found';
  END IF;

  INSERT INTO public.evidence_artifacts (control_id, artifact_type, summary, payload)
  VALUES (
    'webhook.delivery.replay',
    'action',
    format('Webhook delivery %s replayed', _id),
    jsonb_build_object(
      'delivery_id', _id,
      'webhook_id', v_row.webhook_id,
      'event', v_row.event,
      'actor_id', _actor,
      'replayed_at', now()
    )
  );

  RETURN v_row;
END $$;

REVOKE ALL ON FUNCTION public.replay_webhook_delivery(uuid, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.replay_webhook_delivery(uuid, uuid) TO service_role;