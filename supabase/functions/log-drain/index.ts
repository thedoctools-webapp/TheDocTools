// Phase 4 | Log drain. Accepts batched structured logs from the browser and
// admin dashboards, scrubs sensitive keys, writes to public.service_logs.
// Rate-limited per-IP so a runaway client cannot flood the table.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { corsHeaders } from "../_shared/cors.ts";
import { rateLimit, ipFromRequest } from "../_shared/rate-limit.ts";
import { getCaller } from "../_shared/authz.ts";
import { authenticateCronRequest } from "../_shared/cron-auth.ts";
import { canTriageLogs, trustedLogLevel } from "../_shared/log-drain-policy.ts";
import { safeFetch } from "../_shared/ssrf.ts";
import { isUnsafeObjectKey } from "../_shared/security-boundaries.ts";

interface LogEntry {
  level?: "debug" | "info" | "warn" | "error" | "critical";
  name?: string;
  message?: string;
  correlation_id?: string;
  meta?: Record<string, unknown>;
}

const SENSITIVE = /pass(word)?|secret|token|api[_-]?key|authorization|cookie/i;
function scrub(v: unknown, depth = 0): unknown {
  if (depth > 6 || v == null || typeof v !== "object") return v;
  if (Array.isArray(v)) return v.slice(0, 50).map((x) => scrub(x, depth + 1));
  const out: Record<string, unknown> = {};
  for (const [k, val] of Object.entries(v as Record<string, unknown>)) {
    if (isUnsafeObjectKey(k)) continue;
    out[k] = SENSITIVE.test(k) ? "[redacted]" : scrub(val, depth + 1);
  }
  return out;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const ip = ipFromRequest(req);
    if (!(await rateLimit(`log-drain:${ip}`, 120, 60))) {
      return json({ ok: false, error: "rate_limited" }, 429);
    }

    const isManagedJob = authenticateCronRequest(req) === null;
    let isPlatformAdmin = false;
    if (!isManagedJob && req.headers.get("Authorization")?.startsWith("Bearer ")) {
      const caller = await getCaller(req);
      isPlatformAdmin = caller?.isPlatformAdmin ?? false;
    }
    const canTriage = canTriageLogs(isManagedJob, isPlatformAdmin);

    const body = await req.json().catch(() => ({}));
    const entries: LogEntry[] = Array.isArray(body?.entries) ? body.entries : [];
    if (entries.length === 0 || entries.length > 50) {
      return json({ ok: false, error: "invalid_batch" }, 400);
    }

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );

    const rows = entries
      .filter((e) => e.message || e.name)
      .slice(0, 50)
      .map((e) => ({
        name: (e.name ?? "client_log").slice(0, 120),
        level: trustedLogLevel(e.level, canTriage),
        message: (e.message ?? "").slice(0, 1000),
        meta: scrub({
          correlation_id: e.correlation_id ?? null,
          ip,
          ua: req.headers.get("user-agent")?.slice(0, 300) ?? null,
          ...(e.meta ?? {}),
        }) as Record<string, unknown>,
      }));

    if (rows.length) await supabase.from("service_logs").insert(rows);

    // Wave O | Sentry-style error grouping: fingerprint error/critical rows
    // and roll them up into public.error_groups so admins can triage without
    // scanning raw log lines.
    const errorRows = canTriage
      ? rows.filter((r) => r.level === "error" || r.level === "critical")
      : [];
    if (errorRows.length > 0) {
      for (const r of errorRows) {
        try {
          const normalized = r.message
            .replace(/0x[0-9a-f]+/gi, "0x*")
            .replace(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi, "<uuid>")
            .replace(/\b\d{3,}\b/g, "<n>")
            .slice(0, 240);
          const fpSource = `${r.name}::${normalized}`;
          const buf = new TextEncoder().encode(fpSource);
          const hash = await crypto.subtle.digest("SHA-256", buf);
          const fingerprint = Array.from(new Uint8Array(hash))
            .slice(0, 12)
            .map((b) => b.toString(16).padStart(2, "0"))
            .join("");

          const { data: existing } = await supabase
            .from("error_groups")
            .select("id, event_count, resolved_at")
            .eq("fingerprint", fingerprint)
            .maybeSingle();

          // Wave S | notify admins on new error groups or reopens after resolve
          let notify: { kind: "new" | "reopen"; groupId: string; message: string; service: string } | null = null;

          if (existing) {
            const wasResolved = !!existing.resolved_at;
            await supabase.from("error_groups").update({
              event_count: (existing.event_count ?? 0) + 1,
              last_seen_at: new Date().toISOString(),
              resolved_at: null,
            }).eq("id", existing.id);
            if (wasResolved) {
              notify = { kind: "reopen", groupId: existing.id, message: r.message, service: r.name };
            }
          } else {
            const { data: inserted } = await supabase.from("error_groups").insert({
              fingerprint,
              service: r.name,
              message: r.message,
              level: r.level,
              sample: r.meta as Record<string, unknown>,
            }).select("id").maybeSingle();
            if (inserted?.id) {
              notify = { kind: "new", groupId: inserted.id, message: r.message, service: r.name };
            }
          }

          if (notify && r.level === "critical") {
            try {
              const { data: admins } = await supabase
                .from("user_roles")
                .select("user_id")
                .eq("role", "admin");
              const rows = (admins ?? []).map((a: { user_id: string }) => ({
                user_id: a.user_id,
                type: notify!.kind === "new" ? "error_group_new" : "error_group_reopened",
                title: notify!.kind === "new"
                  ? `New critical error: ${notify!.service}`
                  : `Error reopened: ${notify!.service}`,
                body: notify!.message.slice(0, 240),
                link: "/admin/errors",
                payload: { group_id: notify!.groupId, service: notify!.service },
              }));
              if (rows.length) await supabase.from("notifications").insert(rows);
            } catch (err) {
              console.warn("error_group_notify_failed", (err as Error).message);
            }

            // Wave W | fan out to registered Slack / generic webhooks so on-call
            // engineers get pinged outside the app. Failures are logged; the
            // primary in-app notification is already written above.
            try {
              const { data: hooks } = await supabase
                .from("admin_alert_webhooks")
                .select("id,url,kind,secret_header,secret_value,min_level,rate_limit_per_minute,rate_window_start,rate_window_count")
                .eq("enabled", true);
              const nowMs = Date.now();
              const targets: typeof hooks = [];
              for (const h of hooks ?? []) {
                if (h.min_level !== "error" && r.level !== "critical") continue;
                // Wave AF | per-endpoint rate limit (rolling 60s window)
                const limit = h.rate_limit_per_minute ?? 0;
                if (limit > 0) {
                  const winStart = h.rate_window_start ? new Date(h.rate_window_start).getTime() : 0;
                  const withinWindow = nowMs - winStart < 60_000;
                  const count = withinWindow ? (h.rate_window_count ?? 0) : 0;
                  if (withinWindow && count >= limit) {
                    await supabase.from("admin_alert_webhook_deliveries").insert({
                      webhook_id: h.id, group_id: notify!.groupId, service: notify!.service,
                      kind: notify!.kind, level: r.level, status: "rate_limited",
                      error: `Skipped: ${count}/${limit} in current 60s window`,
                      attempt: 0, max_attempts: 0, last_attempt_at: new Date().toISOString(),
                    });
                    continue;
                  }
                  await supabase.from("admin_alert_webhooks").update({
                    rate_window_start: withinWindow ? h.rate_window_start : new Date(nowMs).toISOString(),
                    rate_window_count: count + 1,
                  }).eq("id", h.id);
                }
                targets.push(h);
              }
              const title = notify.kind === "new"
                ? `:rotating_light: New critical error in ${notify.service}`
                : `:warning: Error reopened in ${notify.service}`;
              const text = `${title}\n${notify.message.slice(0, 500)}`;
              await Promise.all(targets.map(async (h) => {
                const controller = new AbortController();
                const t = setTimeout(() => controller.abort(), 2500);
                const payload = h.kind === "slack"
                  ? { text, attachments: [{ color: r.level === "critical" ? "#dc2626" : "#f59e0b", fields: [
                      { title: "Service", value: notify!.service, short: true },
                      { title: "Level", value: r.level, short: true },
                      { title: "Group", value: notify!.groupId, short: false },
                    ] }] }
                  : { source: "doctools.alerts", kind: notify!.kind, level: r.level,
                      service: notify!.service, message: notify!.message,
                      group_id: notify!.groupId, link: "/admin/errors" };
                const startedAt = Date.now();
                let status: string = "ok";
                let responseStatus: number | null = null;
                let errorMsg: string | null = null;
                try {
                  const res = await safeFetch(h.url, {
                    method: "POST",
                    headers: {
                      "content-type": "application/json",
                      ...(h.secret_header && h.secret_value
                        ? { [h.secret_header]: h.secret_value }
                        : {}),
                    },
                    body: JSON.stringify(payload),
                    signal: controller.signal,
                  }).finally(() => clearTimeout(t));
                  responseStatus = res.status;
                  if (!res.ok) {
                    status = "failed";
                    errorMsg = `HTTP ${res.status}`;
                  }
                } catch (err) {
                  status = "failed";
                  errorMsg = (err as Error).message;
                  console.warn("alert_webhook_failed", h.id, errorMsg);
                }
                // Wave X | log delivery for admin visibility
                // Wave Y | on failure schedule an exponential-backoff retry
                try {
                  const nextRetryAt = status === "failed"
                    ? new Date(Date.now() + 60_000).toISOString() // first retry in 60s
                    : null;
                  await supabase.from("admin_alert_webhook_deliveries").insert({
                    webhook_id: h.id,
                    group_id: notify!.groupId,
                    service: notify!.service,
                    kind: notify!.kind,
                    level: r.level,
                    status,
                    response_status: responseStatus,
                    error: errorMsg,
                    duration_ms: Date.now() - startedAt,
                    attempt: 1,
                    max_attempts: 5,
                    next_retry_at: nextRetryAt,
                    last_attempt_at: new Date().toISOString(),
                    payload: status === "failed" ? payload : null,
                  });
                } catch (err) {
                  console.warn("alert_delivery_log_failed", (err as Error).message);
                }
              }));
            } catch (err) {
              console.warn("alert_webhook_fanout_failed", (err as Error).message);
            }
          }
        } catch (err) {
          console.warn("error_group_upsert_failed", (err as Error).message);
        }
      }
    }

    // Fan out to an external observability sink (Better Stack / Datadog /
    // Grafana Loki HTTP push / generic webhook). Failures are logged but
    // never surfaced — the primary write already succeeded.
    const sink = Deno.env.get("LOG_DRAIN_WEBHOOK_URL");
    if (canTriage && sink && rows.length) {
      const authToken = Deno.env.get("LOG_DRAIN_WEBHOOK_TOKEN");
      try {
        const controller = new AbortController();
        const t = setTimeout(() => controller.abort(), 2000);
        await fetch(sink, {
          method: "POST",
          headers: {
            "content-type": "application/json",
            ...(authToken ? { authorization: `Bearer ${authToken}` } : {}),
          },
          body: JSON.stringify({ source: "doctools.log-drain", batch: rows }),
          signal: controller.signal,
        }).finally(() => clearTimeout(t));
      } catch (err) {
        console.warn("log-drain forward failed", (err as Error).message);
      }
    }

    return json({ ok: true, ingested: rows.length });
  } catch (e) {
    console.error("log-drain error", e);
    return json({ ok: false, error: String(e) }, 500);
  }
});

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "content-type": "application/json" },
  });
}
