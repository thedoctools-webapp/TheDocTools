// Phase 7 | Webhook Platform | delivery worker.
// Claims a batch of due deliveries (FOR UPDATE SKIP LOCKED, per-subscription
// concurrency + rate limits enforced in SQL), signs the versioned payload,
// POSTs through the SSRF-safe fetch wrapper, then records the attempt. The
// retry / dead-letter decision lives in `wh_record_attempt` so every caller
// (worker, replay, manual) gets identical semantics.
//
// Semantics: at-least-once. Consumers MUST de-duplicate on `event_id`.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { corsHeaders } from "../_shared/cors.ts";
import { safeFetch } from "../_shared/ssrf.ts";
import { signPayload, WEBHOOK_API_VERSION } from "../_shared/webhooks/signature.ts";
import { requirePlatformAdminOrCronRequest } from "../_shared/authz.ts";

const MAX_BATCH = 50;

type Delivery = {
  id: string;
  event_id: string;
  subscription_id: string;
  event_type: string;
  attempt: number;
  queue: string;
};

function classify(err: unknown): string {
  const m = String(err).toLowerCase();
  if (m.includes("abort") || m.includes("timeout")) return "timeout";
  if (m.includes("ssrf_")) return "blocked_url";
  if (m.includes("dns") || m.includes("name not resolved") || m.includes("getaddrinfo")) return "dns_failure";
  if (m.includes("tls") || m.includes("certificate") || m.includes("ssl")) return "tls_failure";
  return "network_error";
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  const authDenied = await requirePlatformAdminOrCronRequest(req);
  if (authDenied) return authDenied;

  const started = Date.now();
  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  );

  let batch = MAX_BATCH;
  try {
    const body = req.method === "POST" ? await req.json().catch(() => ({})) : {};
    if (typeof body?.limit === "number") batch = Math.max(1, Math.min(MAX_BATCH, body.limit));
  } catch { /* defaults */ }

  const workerId = `wh-worker-${crypto.randomUUID().slice(0, 8)}`;
  const { data: claimed, error: claimErr } = await supabase.rpc("wh_claim_deliveries", {
    _limit: batch,
    _worker: workerId,
  });
  if (claimErr) return json({ ok: false, error: claimErr.message }, 500);

  const deliveries = (claimed ?? []) as Delivery[];
  let succeeded = 0, failed = 0, dead = 0;

  for (const d of deliveries) {
    const [{ data: sub }, { data: event }, { data: secrets }] = await Promise.all([
      supabase.from("wh_subscriptions")
        .select("id, url, timeout_ms, payload_version, org_id, tenant_id, status")
        .eq("id", d.subscription_id).maybeSingle(),
      supabase.from("wh_events")
        .select("id, event_type, event_version, tenant_id, org_id, resource_id, request_id, trace_id, data, metadata, occurred_at")
        .eq("id", d.event_id).maybeSingle(),
      supabase.from("wh_subscription_secrets")
        .select("secret, key_version").eq("subscription_id", d.subscription_id)
        .eq("active", true).order("key_version", { ascending: false }),
    ]);

    if (!sub || !event || sub.status !== "active") {
      await supabase.rpc("wh_record_attempt", {
        _delivery_id: d.id, _http_status: null, _latency_ms: 0,
        _error_class: "invalid_endpoint", _error: "subscription inactive or event missing",
        _response_snippet: null, _retry_after_s: null,
      });
      dead++;
      continue;
    }

    const timestamp = Math.floor(Date.now() / 1000);
    const payload = {
      id: event.id,
      type: event.event_type,
      version: event.event_version,
      api_version: WEBHOOK_API_VERSION,
      payload_version: sub.payload_version ?? 1,
      created_at: event.occurred_at,
      tenant_id: event.tenant_id,
      organization_id: event.org_id,
      resource_id: event.resource_id,
      request_id: event.request_id,
      trace_id: event.trace_id,
      delivery: { id: d.id, attempt: d.attempt, queue: d.queue },
      data: event.data ?? {},
      metadata: event.metadata ?? {},
    };
    const raw = JSON.stringify(payload);
    const signature = await signPayload(
      (secrets ?? []) as { secret: string; key_version: number }[],
      timestamp,
      raw,
    );

    const t0 = Date.now();
    let httpStatus: number | null = null;
    let errorClass: string | null = null;
    let errorMsg: string | null = null;
    let snippet: string | null = null;
    let retryAfter: number | null = null;

    try {
      const res = await safeFetch(sub.url, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "user-agent": "DocTools-Webhooks/1.0",
          "x-doctools-event-id": event.id,
          "x-doctools-event-type": event.event_type,
          "x-doctools-delivery-id": d.id,
          "x-doctools-attempt": String(d.attempt),
          "x-doctools-timestamp": String(timestamp),
          "x-doctools-signature": signature,
          "x-doctools-api-version": WEBHOOK_API_VERSION,
        },
        body: raw,
      }, { timeoutMs: sub.timeout_ms ?? 10000, maxBytes: 65536 });
      httpStatus = res.status;
      snippet = (await res.text().catch(() => "")).slice(0, 500);
      if (res.status === 429 || res.status >= 500) {
        const ra = Number(res.headers.get("retry-after"));
        if (Number.isFinite(ra) && ra > 0) retryAfter = ra;
      }
      if (!(res.status >= 200 && res.status < 300)) {
        errorClass = res.status === 401 || res.status === 403
          ? "auth_failure"
          : res.status === 429
            ? "rate_limited"
            : res.status >= 500 ? "server_failure" : "client_failure";
        errorMsg = `HTTP ${res.status}`;
      }
    } catch (e) {
      errorClass = classify(e);
      errorMsg = String(e).slice(0, 400);
    }

    const { data: after } = await supabase.rpc("wh_record_attempt", {
      _delivery_id: d.id,
      _http_status: httpStatus,
      _latency_ms: Date.now() - t0,
      _error_class: errorClass,
      _error: errorMsg,
      _response_snippet: snippet,
      _retry_after_s: retryAfter,
    });
    const status = (Array.isArray(after) ? after[0] : after)?.status;
    if (status === "succeeded") succeeded++;
    else if (status === "dead") dead++;
    else failed++;

    // OTel-shaped structured log | no payload bodies, no secrets.
    console.log(JSON.stringify({
      severity: errorClass ? "WARNING" : "INFO",
      event: "webhook.delivery.attempt",
      delivery_id: d.id,
      subscription_id: d.subscription_id,
      event_type: event.event_type,
      attempt: d.attempt,
      http_status: httpStatus,
      latency_ms: Date.now() - t0,
      error_class: errorClass,
      final_status: status,
      trace_id: event.trace_id,
    }));
  }

  return json({
    ok: true, worker: workerId, claimed: deliveries.length,
    succeeded, failed, dead, duration_ms: Date.now() - started,
  });
});

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "content-type": "application/json" },
  });
}
