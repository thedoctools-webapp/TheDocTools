// Phase 7 | Webhook Platform | server-side publish SDK.
// Business modules call `publishWebhookEvent(...)` and never touch delivery,
// signing, queueing or retries. Publishing is fire-and-forget safe: a failure
// to publish must never fail the caller's business transaction.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

export type WebhookEventInput = {
  eventType: string;
  data?: Record<string, unknown>;
  orgId?: string | null;
  tenantId?: string | null;
  resourceId?: string | null;
  actorId?: string | null;
  metadata?: Record<string, unknown>;
  environment?: "production" | "staging" | "development";
  requestId?: string | null;
  traceId?: string | null;
  /** Idempotency: same key = same event, published once. */
  dedupKey?: string | null;
};

function admin() {
  return createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  );
}

export async function publishWebhookEvent(
  input: WebhookEventInput,
): Promise<{ ok: boolean; eventId?: string; deliveries?: number; error?: string }> {
  try {
    const { data, error } = await admin().rpc("wh_publish_event", {
      _event_type: input.eventType,
      _data: input.data ?? {},
      _org_id: input.orgId ?? null,
      _tenant_id: input.tenantId ?? null,
      _resource_id: input.resourceId ?? null,
      _actor_id: input.actorId ?? null,
      _metadata: input.metadata ?? {},
      _environment: input.environment ?? "production",
      _request_id: input.requestId ?? null,
      _trace_id: input.traceId ?? null,
      _dedup_key: input.dedupKey ?? null,
    });
    if (error) throw new Error(error.message);
    const row = Array.isArray(data) ? data[0] : data;
    return { ok: true, eventId: row?.event_id, deliveries: row?.deliveries ?? 0 };
  } catch (e) {
    // Never propagate: webhook fan-out is not allowed to break business flows.
    console.error(JSON.stringify({
      severity: "ERROR",
      event: "webhook.publish.failed",
      event_type: input.eventType,
      error: String(e),
    }));
    return { ok: false, error: String(e) };
  }
}
