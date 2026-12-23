// Phase 7 | Webhook Platform | customer + admin control-plane API.
//
// POST /webhook-platform?action=<action>
//   subscriptions.list | subscriptions.create | subscriptions.update
//   subscriptions.delete | subscriptions.pause | subscriptions.resume
//   subscriptions.rotate_secret | subscriptions.verify | subscriptions.test
//   deliveries.list | deliveries.get | replay | health | metrics | events.publish
//
// Every action: JWT auth -> org authorization -> zod validation -> rate limit
// -> idempotent write -> RFC 7807 style error envelope. Secrets are returned
// exactly once, at creation and rotation, and never stored client-readable.
import { createClient } from "npm:@supabase/supabase-js@2";
import { z } from "https://esm.sh/zod@3.23.8";
import { corsHeaders } from "../_shared/cors.ts";
import { rateLimit, ipFromRequest } from "../_shared/rate-limit.ts";
import { assertPublicUrl } from "../_shared/ssrf.ts";
import { hasVerifiedAdminSession } from "../_shared/security-boundaries.ts";
import { newSecret, hmacHex, WEBHOOK_API_VERSION } from "../_shared/webhooks/signature.ts";
import { publishWebhookEvent } from "../_shared/webhooks/publish.ts";

const admin = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
);

const SubscriptionInput = z.object({
  org_id: z.string().uuid(),
  name: z.string().trim().min(1).max(120).optional(),
  url: z.string().trim().url().max(2000),
  description: z.string().trim().max(500).optional().nullable(),
  event_types: z.array(z.string().trim().min(1).max(120)).min(1).max(200),
  filters: z.record(z.unknown()).optional(),
  environment: z.enum(["production", "staging", "development"]).optional(),
  priority: z.enum(["high", "standard", "low"]).optional(),
  max_attempts: z.number().int().min(1).max(20).optional(),
  timeout_ms: z.number().int().min(1000).max(30000).optional(),
  rate_limit_per_minute: z.number().int().min(1).max(10000).optional(),
  concurrency_limit: z.number().int().min(1).max(64).optional(),
  verification_method: z.enum(["challenge", "signed", "test_event", "trusted_admin"]).optional(),
});

function problem(status: number, title: string, detail?: string) {
  return new Response(JSON.stringify({
    type: `https://thedoctools.com/problems/${title}`,
    title, status, detail,
  }), { status, headers: { ...corsHeaders, "content-type": "application/problem+json" } });
}
function ok(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "content-type": "application/json", "x-webhook-api-version": WEBHOOK_API_VERSION },
  });
}

async function auth(req: Request) {
  const header = req.headers.get("Authorization");
  if (!header?.startsWith("Bearer ")) return null;
  const { data, error } = await admin.auth.getClaims(header.slice(7));
  if (error || !data?.claims?.sub) return null;
  return String(data.claims.sub);
}

async function isPlatformAdmin(userId: string, authorization: string | null) {
  const [a, s] = await Promise.all([
    admin.rpc("has_role", { _user_id: userId, _role: "admin" }),
    admin.rpc("has_role", { _user_id: userId, _role: "super_admin" }),
  ]);
  return hasVerifiedAdminSession(Boolean(a.data || s.data), authorization);
}

/** Read access = org member. Write access = org owner/admin or platform admin with AAL2. */
async function authorize(userId: string, orgId: string, write: boolean, authorization: string | null) {
  const { data: m } = await admin.from("org_memberships")
    .select("role").eq("org_id", orgId).eq("user_id", userId).maybeSingle();
  if (await isPlatformAdmin(userId, authorization)) return { allowed: true, platformAdmin: true };
  if (!m) return { allowed: false, platformAdmin: false };
  if (write && (
    !["owner", "admin"].includes(String(m.role)) ||
    !hasVerifiedAdminSession(true, authorization)
  )) {
    return { allowed: false, platformAdmin: false };
  }
  return { allowed: true, platformAdmin: false };
}

async function audit(orgId: string | null, subId: string | null, actor: string, action: string, detail: unknown = {}) {
  await admin.from("wh_audit_logs").insert({
    org_id: orgId, subscription_id: subId, actor_id: actor, action, detail: detail as never,
  });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    if (!(await rateLimit(`webhook-platform:${ipFromRequest(req)}`, 180, 60))) {
      return problem(429, "rate_limited", "Too many control-plane requests");
    }
    const userId = await auth(req);
    if (!userId) return problem(401, "unauthorized", "Authentication required");

    const url = new URL(req.url);
    const action = url.searchParams.get("action") ?? "";
    const body = req.method === "GET" ? {} : await req.json().catch(() => ({}));

    switch (action) {
      // ---------------- subscriptions -------------------------------
      case "subscriptions.list": {
        const orgId = url.searchParams.get("org_id") ?? body.org_id;
        if (!orgId) return problem(400, "bad_request", "org_id required");
        const az = await authorize(userId, orgId, false, req.headers.get("Authorization"));
        if (!az.allowed) return problem(403, "forbidden", "Not a member of this organization");
        const { data, error } = await admin.from("wh_subscriptions")
          .select("id,name,url,description,event_types,filters,environment,status,priority,max_attempts,timeout_ms,rate_limit_per_minute,concurrency_limit,verification_method,verified_at,paused_at,suspended_at,suspend_reason,created_at,updated_at")
          .eq("org_id", orgId).is("deleted_at", null)
          .order("created_at", { ascending: false });
        if (error) return problem(500, "internal", error.message);
        const ids = (data ?? []).map((s) => s.id);
        const { data: health } = ids.length
          ? await admin.from("wh_endpoint_health").select("*").in("subscription_id", ids)
          : { data: [] as unknown[] };
        return ok({ subscriptions: data ?? [], health: health ?? [] });
      }

      case "subscriptions.create": {
        const parsed = SubscriptionInput.safeParse(body);
        if (!parsed.success) return problem(400, "validation_failed", JSON.stringify(parsed.error.flatten().fieldErrors));
        const input = parsed.data;
        const az = await authorize(userId, input.org_id, true, req.headers.get("Authorization"));
        if (!az.allowed) return problem(403, "forbidden", "Organization admin required");
        try { assertPublicUrl(input.url); } catch (e) {
          return problem(422, "unsafe_url", `Endpoint rejected: ${String(e)}`);
        }
        // Only registered, non-archived event types may be subscribed.
        const { data: defs } = await admin.from("wh_event_defs")
          .select("event_type").in("event_type", input.event_types.filter((t) => t !== "*"));
        const known = new Set((defs ?? []).map((d) => d.event_type));
        const unknown = input.event_types.filter((t) => t !== "*" && !known.has(t));
        if (unknown.length) return problem(422, "unknown_event_type", `Unregistered: ${unknown.join(", ")}`);

        const trusted = input.verification_method === "trusted_admin" && az.platformAdmin;
        const verificationToken = crypto.randomUUID();
        const { data: sub, error } = await admin.from("wh_subscriptions").insert({
          org_id: input.org_id,
          name: input.name ?? "Webhook endpoint",
          url: input.url,
          description: input.description ?? null,
          event_types: input.event_types,
          filters: (input.filters ?? {}) as never,
          environment: input.environment ?? "production",
          priority: input.priority ?? "standard",
          max_attempts: input.max_attempts ?? 8,
          timeout_ms: input.timeout_ms ?? 10000,
          rate_limit_per_minute: input.rate_limit_per_minute ?? 600,
          concurrency_limit: input.concurrency_limit ?? 4,
          verification_method: trusted ? "trusted_admin" : (input.verification_method ?? "challenge"),
          verification_token: verificationToken,
          verified_at: trusted ? new Date().toISOString() : null,
          status: trusted ? "active" : "pending_verification",
          created_by: userId,
        }).select("*").single();
        if (error) return problem(500, "internal", error.message);

        const secret = newSecret();
        await admin.from("wh_subscription_secrets").insert({ subscription_id: sub.id, secret, key_version: 1 });
        await admin.from("wh_endpoint_health").insert({ subscription_id: sub.id, org_id: sub.org_id });
        await audit(sub.org_id, sub.id, userId, "WebhookSubscriptionCreated", { url: sub.url, event_types: sub.event_types });
        return ok({
          subscription: { ...sub, verification_token: undefined },
          secret, // shown exactly once
          verification_token: trusted ? null : verificationToken,
        }, 201);
      }

      case "subscriptions.update": {
        const id = body.id;
        if (!id) return problem(400, "bad_request", "id required");
        const { data: existing } = await admin.from("wh_subscriptions").select("*").eq("id", id).maybeSingle();
        if (!existing) return problem(404, "not_found", "Subscription not found");
        const az = await authorize(userId, existing.org_id, true, req.headers.get("Authorization"));
        if (!az.allowed) return problem(403, "forbidden", "Organization admin required");

        const patch: Record<string, unknown> = {};
        if (typeof body.name === "string") patch.name = body.name.slice(0, 120);
        if (typeof body.description === "string" || body.description === null) patch.description = body.description;
        if (Array.isArray(body.event_types) && body.event_types.length) patch.event_types = body.event_types;
        if (body.filters && typeof body.filters === "object") patch.filters = body.filters;
        for (const k of ["max_attempts", "timeout_ms", "rate_limit_per_minute", "concurrency_limit"]) {
          if (typeof body[k] === "number") patch[k] = body[k];
        }
        if (["high", "standard", "low"].includes(body.priority)) patch.priority = body.priority;
        if (typeof body.url === "string" && body.url !== existing.url) {
          try { assertPublicUrl(body.url); } catch (e) { return problem(422, "unsafe_url", String(e)); }
          // URL change invalidates verification.
          patch.url = body.url;
          patch.verified_at = null;
          patch.status = "pending_verification";
          patch.verification_token = crypto.randomUUID();
        }
        const { data: updated, error } = await admin.from("wh_subscriptions")
          .update(patch).eq("id", id).select("*").single();
        if (error) return problem(500, "internal", error.message);
        await audit(existing.org_id, id, userId, "WebhookSubscriptionUpdated", { fields: Object.keys(patch) });
        return ok({ subscription: { ...updated, verification_token: undefined } });
      }

      case "subscriptions.pause":
      case "subscriptions.resume":
      case "subscriptions.delete": {
        const id = body.id;
        if (!id) return problem(400, "bad_request", "id required");
        const { data: existing } = await admin.from("wh_subscriptions").select("*").eq("id", id).maybeSingle();
        if (!existing) return problem(404, "not_found", "Subscription not found");
        const az = await authorize(userId, existing.org_id, true, req.headers.get("Authorization"));
        if (!az.allowed) return problem(403, "forbidden", "Organization admin required");

        const patch = action === "subscriptions.pause"
          ? { status: "paused", paused_at: new Date().toISOString() }
          : action === "subscriptions.resume"
            ? {
                status: existing.verified_at ? "active" : "pending_verification",
                paused_at: null, suspended_at: null, suspend_reason: null,
              }
            : { status: "disabled", deleted_at: new Date().toISOString() };
        const { error } = await admin.from("wh_subscriptions").update(patch).eq("id", id);
        if (error) return problem(500, "internal", error.message);
        if (action === "subscriptions.delete") {
          await admin.from("wh_deliveries").update({ status: "canceled" })
            .eq("subscription_id", id).in("status", ["queued", "failed"]);
        }
        if (action === "subscriptions.resume") {
          await admin.from("wh_endpoint_health")
            .update({ state: "unknown", consecutive_failures: 0 }).eq("subscription_id", id);
        }
        const evt = action === "subscriptions.pause"
          ? "WebhookSubscriptionPaused"
          : action === "subscriptions.resume" ? "WebhookSubscriptionResumed" : "WebhookSubscriptionDeleted";
        await audit(existing.org_id, id, userId, evt);
        return ok({ id, status: patch.status });
      }

      case "subscriptions.rotate_secret": {
        const id = body.id;
        if (!id) return problem(400, "bad_request", "id required");
        const { data: existing } = await admin.from("wh_subscriptions").select("*").eq("id", id).maybeSingle();
        if (!existing) return problem(404, "not_found", "Subscription not found");
        const az = await authorize(userId, existing.org_id, true, req.headers.get("Authorization"));
        if (!az.allowed) return problem(403, "forbidden", "Organization admin required");
        const { data: current } = await admin.from("wh_subscription_secrets")
          .select("key_version").eq("subscription_id", id).order("key_version", { ascending: false }).limit(1);
        const nextVersion = ((current?.[0]?.key_version as number | undefined) ?? 0) + 1;
        const secret = newSecret();
        // Overlap window: old key stays active 24h so consumers can migrate.
        const graceUntil = new Date(Date.now() + 24 * 3600_000).toISOString();
        await admin.from("wh_subscription_secrets")
          .update({ expires_at: graceUntil }).eq("subscription_id", id).eq("active", true);
        await admin.from("wh_subscription_secrets")
          .insert({ subscription_id: id, secret, key_version: nextVersion });
        await audit(existing.org_id, id, userId, "WebhookSecretRotated", { key_version: nextVersion });
        return ok({ secret, key_version: nextVersion, previous_key_expires_at: graceUntil });
      }

      case "subscriptions.verify": {
        const id = body.id;
        if (!id) return problem(400, "bad_request", "id required");
        const { data: sub } = await admin.from("wh_subscriptions").select("*").eq("id", id).maybeSingle();
        if (!sub) return problem(404, "not_found", "Subscription not found");
        const az = await authorize(userId, sub.org_id, true, req.headers.get("Authorization"));
        if (!az.allowed) return problem(403, "forbidden", "Organization admin required");

        // Challenge-response: GET ?wh_challenge=<token>, endpoint echoes token.
        const { data: secrets } = await admin.from("wh_subscription_secrets")
          .select("secret").eq("subscription_id", id).eq("active", true).limit(1);
        const token = sub.verification_token ?? crypto.randomUUID();
        const ts = Math.floor(Date.now() / 1000);
        const sig = await hmacHex(secrets?.[0]?.secret ?? "", `${ts}.${token}`);
        const probe = new URL(sub.url);
        probe.searchParams.set("wh_challenge", token);

        let verified = false, detail = "";
        try {
          const { safeFetch } = await import("../_shared/ssrf.ts");
          const res = await safeFetch(probe.toString(), {
            method: "GET",
            headers: {
              "x-doctools-challenge": token,
              "x-doctools-timestamp": String(ts),
              "x-doctools-signature": `t=${ts},v1=${sig}`,
            },
          }, { timeoutMs: 8000, maxBytes: 8192 });
          const text = (await res.text()).trim();
          verified = res.ok && text.includes(token);
          detail = verified ? "challenge echoed" : `status=${res.status} body_mismatch`;
        } catch (e) {
          detail = String(e).slice(0, 200);
        }

        if (verified) {
          await admin.from("wh_subscriptions").update({
            verified_at: new Date().toISOString(),
            status: sub.status === "pending_verification" ? "active" : sub.status,
          }).eq("id", id);
        }
        await audit(sub.org_id, id, userId, verified ? "WebhookEndpointVerified" : "WebhookEndpointVerificationFailed", { detail });
        return ok({ verified, detail });
      }

      case "subscriptions.test": {
        const id = body.id;
        if (!id) return problem(400, "bad_request", "id required");
        const { data: sub } = await admin.from("wh_subscriptions").select("*").eq("id", id).maybeSingle();
        if (!sub) return problem(404, "not_found", "Subscription not found");
        const az = await authorize(userId, sub.org_id, true, req.headers.get("Authorization"));
        if (!az.allowed) return problem(403, "forbidden", "Organization admin required");

        const { data: ev, error: evErr } = await admin.from("wh_events").insert({
          event_type: "webhook.test", org_id: sub.org_id, tenant_id: sub.tenant_id,
          environment: sub.environment, resource_id: sub.id, actor_id: userId,
          data: { message: "This is a synthetic DocTools webhook test event." } as never,
          metadata: { synthetic: true } as never,
        }).select("id").single();
        if (evErr) return problem(500, "internal", evErr.message);

        const { error: dErr } = await admin.from("wh_deliveries").insert({
          event_id: ev.id, subscription_id: sub.id, org_id: sub.org_id,
          event_type: "webhook.test", queue: "high", priority: 1,
          max_attempts: 1, idempotency_key: `${ev.id}:${sub.id}:test`,
        });
        if (dErr) return problem(500, "internal", dErr.message);
        await audit(sub.org_id, id, userId, "WebhookTestSent", { event_id: ev.id });
        return ok({ queued: true, event_id: ev.id });
      }

      // ---------------- deliveries ----------------------------------
      case "deliveries.list": {
        const orgId = url.searchParams.get("org_id") ?? body.org_id;
        if (!orgId) return problem(400, "bad_request", "org_id required");
        if (!(await authorize(userId, orgId, false, req.headers.get("Authorization"))).allowed) return problem(403, "forbidden");
        const status = url.searchParams.get("status");
        const subId = url.searchParams.get("subscription_id");
        const eventType = url.searchParams.get("event_type");
        const limit = Math.min(Number(url.searchParams.get("limit") ?? 100), 500);
        let q = admin.from("wh_deliveries")
          .select("id,event_id,subscription_id,event_type,queue,status,attempt,max_attempts,http_status,latency_ms,error_class,last_error,next_attempt_at,delivered_at,replay_of,created_at")
          .eq("org_id", orgId).order("created_at", { ascending: false }).limit(limit);
        if (status) q = q.eq("status", status);
        if (subId) q = q.eq("subscription_id", subId);
        if (eventType) q = q.eq("event_type", eventType);
        const { data, error } = await q;
        if (error) return problem(500, "internal", error.message);
        return ok({ deliveries: data ?? [] });
      }

      case "deliveries.get": {
        const id = url.searchParams.get("id") ?? body.id;
        if (!id) return problem(400, "bad_request", "id required");
        const { data: d } = await admin.from("wh_deliveries").select("*").eq("id", id).maybeSingle();
        if (!d) return problem(404, "not_found", "Delivery not found");
        if (!(await authorize(userId, d.org_id, false, req.headers.get("Authorization"))).allowed) return problem(403, "forbidden");
        const [{ data: attempts }, { data: event }] = await Promise.all([
          admin.from("wh_delivery_attempts").select("*").eq("delivery_id", id).order("attempt"),
          admin.from("wh_events").select("*").eq("id", d.event_id).maybeSingle(),
        ]);
        return ok({ delivery: d, attempts: attempts ?? [], event });
      }

      // ---------------- replay --------------------------------------
      case "replay": {
        const schema = z.object({
          mode: z.enum(["event", "delivery", "failed", "subscription", "event_type", "time_range"]),
          org_id: z.string().uuid(),
          subscription_id: z.string().uuid().optional().nullable(),
          event_id: z.string().uuid().optional().nullable(),
          delivery_id: z.string().uuid().optional().nullable(),
          event_type: z.string().max(120).optional().nullable(),
          from_ts: z.string().optional().nullable(),
          to_ts: z.string().optional().nullable(),
          limit: z.number().int().min(1).max(5000).optional(),
        });
        const parsed = schema.safeParse(body);
        if (!parsed.success) return problem(400, "validation_failed", JSON.stringify(parsed.error.flatten().fieldErrors));
        const p = parsed.data;
        if (!(await authorize(userId, p.org_id, true, req.headers.get("Authorization"))).allowed) return problem(403, "forbidden", "Organization admin required");
        const { data, error } = await admin.rpc("wh_replay", {
          _mode: p.mode, _org_id: p.org_id,
          _subscription_id: p.subscription_id ?? null,
          _event_id: p.event_id ?? null, _delivery_id: p.delivery_id ?? null,
          _event_type: p.event_type ?? null,
          _from_ts: p.from_ts ?? null, _to_ts: p.to_ts ?? null,
          _limit: p.limit ?? 500, _actor: userId,
        });
        if (error) return problem(500, "internal", error.message);
        return ok({ replay: Array.isArray(data) ? data[0] : data });
      }

      // ---------------- observability -------------------------------
      case "health": {
        const orgId = url.searchParams.get("org_id") ?? body.org_id;
        if (!orgId) return problem(400, "bad_request", "org_id required");
        if (!(await authorize(userId, orgId, false, req.headers.get("Authorization"))).allowed) return problem(403, "forbidden");
        const { data, error } = await admin.from("wh_endpoint_health").select("*").eq("org_id", orgId);
        if (error) return problem(500, "internal", error.message);
        return ok({ health: data ?? [] });
      }

      case "metrics": {
        const orgId = url.searchParams.get("org_id") ?? body.org_id;
        const hours = Math.min(Number(url.searchParams.get("hours") ?? 24), 720);
        if (!orgId) return problem(400, "bad_request", "org_id required");
        if (!(await authorize(userId, orgId, false, req.headers.get("Authorization"))).allowed) return problem(403, "forbidden");
        const { data, error } = await admin.rpc("wh_dashboard_metrics", { _org: orgId, _hours: hours });
        if (error) return problem(500, "internal", error.message);
        return ok({ metrics: data });
      }

      case "events.publish": {
        // Manual publish, platform admins only | used for backfills and drills.
        if (!(await isPlatformAdmin(userId, req.headers.get("Authorization")))) {
          return problem(403, "forbidden", "Platform admin with two-step verification required");
        }
        const schema = z.object({
          event_type: z.string().min(1).max(120),
          org_id: z.string().uuid().optional().nullable(),
          data: z.record(z.unknown()).optional(),
          metadata: z.record(z.unknown()).optional(),
          resource_id: z.string().max(200).optional().nullable(),
          dedup_key: z.string().max(200).optional().nullable(),
        });
        const parsed = schema.safeParse(body);
        if (!parsed.success) return problem(400, "validation_failed", JSON.stringify(parsed.error.flatten().fieldErrors));
        const res = await publishWebhookEvent({
          eventType: parsed.data.event_type,
          orgId: parsed.data.org_id ?? null,
          data: parsed.data.data ?? {},
          metadata: parsed.data.metadata ?? {},
          resourceId: parsed.data.resource_id ?? null,
          actorId: userId,
          dedupKey: parsed.data.dedup_key ?? null,
        });
        if (!res.ok) return problem(422, "publish_failed", res.error);
        return ok(res, 202);
      }

      default:
        return problem(400, "unknown_action", `Unsupported action: ${action}`);
    }
  } catch (e) {
    console.error(JSON.stringify({ severity: "ERROR", event: "webhook.platform.error", error: String(e) }));
    return problem(500, "internal", "Unexpected error");
  }
});
