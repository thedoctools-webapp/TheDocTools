// Security Center edge function.
// ops:
//  - ingest: normalize + persist security events, append to the hash-chained audit trail
//  - detect: run correlation rules over recent events, upsert detections, update risk scores
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { createClient } from "npm:@supabase/supabase-js@2";
import { canIngestSecurityEvents, severityForSecurityEvent } from "../_shared/security-event-policy.ts";
import { recordedAddress } from "../_shared/rate-limit-policy.ts";
import { hasVerifiedAdminSession } from "../_shared/security-boundaries.ts";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY")!;

const SEVERITIES = ["info", "low", "medium", "high", "critical"] as const;
type Severity = (typeof SEVERITIES)[number];

const admin = createClient(SUPABASE_URL, SERVICE_KEY, { auth: { persistSession: false } });

async function sha256(input: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(input));
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

function str(v: unknown, max = 512): string | null {
  if (typeof v !== "string") return null;
  const s = v.trim();
  return s ? s.slice(0, max) : null;
}

function clampSeverity(v: unknown): Severity {
  return SEVERITIES.includes(v as Severity) ? (v as Severity) : "info";
}

async function getActor(req: Request): Promise<{ id: string | null; isAdmin: boolean }> {
  const authHeader = req.headers.get("Authorization") ?? "";
  if (!authHeader.startsWith("Bearer ")) return { id: null, isAdmin: false };
  const client = createClient(SUPABASE_URL, ANON_KEY, {
    global: { headers: { Authorization: authHeader } },
    auth: { persistSession: false },
  });
  const { data } = await client.auth.getUser();
  const id = data.user?.id ?? null;
  if (!id) return { id: null, isAdmin: false };
  const [{ data: isAdmin }, { data: isSuperAdmin }] = await Promise.all([
    admin.rpc("has_role", { _user_id: id, _role: "admin" }),
    admin.rpc("has_role", { _user_id: id, _role: "super_admin" }),
  ]);
  return {
    id,
    isAdmin: hasVerifiedAdminSession(isAdmin === true || isSuperAdmin === true, authHeader),
  };
}

function clientIp(req: Request): string | null {
  return recordedAddress(req.headers);
}

async function ingest(req: Request, actor: { id: string | null; isAdmin: boolean }, body: Record<string, unknown>) {
  const rawEvents = Array.isArray(body.events) ? body.events.slice(0, 50) : [];
  if (rawEvents.length === 0) {
    return new Response(JSON.stringify({ error: "events array required" }), {
      status: 400,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
  const ip = clientIp(req);
  const ipHash = ip ? await sha256(`${ip}:doctools-sec`) : null;
  const ua = req.headers.get("user-agent")?.slice(0, 300) ?? null;
  const country = req.headers.get("cf-ipcountry") ?? req.headers.get("x-vercel-ip-country") ?? null;

  const rows: Record<string, unknown>[] = [];
  for (const raw of rawEvents) {
    const e = (raw ?? {}) as Record<string, unknown>;
    const category = str(e.category, 64);
    const action = str(e.action, 128);
    if (!category || !action) continue;
    rows.push({
      event_key: str(e.eventKey, 200),
      category,
      action,
      severity: severityForSecurityEvent(e.severity, actor.isAdmin),
      outcome: str(e.outcome, 32) ?? "success",
      actor_id: actor.id,
      actor_type: "user",
      target_type: str(e.targetType, 64),
      target_id: str(e.targetId, 200),
      source: str(e.source, 64) ?? "app",
      ip_hash: ipHash,
      country,
      user_agent: ua,
      device_id: str(e.deviceId, 128),
      session_id: str(e.sessionId, 128),
      trace_id: str(e.traceId, 64),
      environment: str(e.environment, 32) ?? "production",
      metadata: typeof e.metadata === "object" && e.metadata ? e.metadata : {},
    });
  }
  if (rows.length === 0) {
    return new Response(JSON.stringify({ accepted: 0 }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
  const { data, error } = await admin
    .from("sec_events")
    .upsert(rows, { onConflict: "event_key", ignoreDuplicates: true })
    .select("id, category, action, severity");
  if (error) {
    return new Response(JSON.stringify({ error: error.message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
  // Chain high-signal events into the tamper-resistant audit trail.
  for (const row of data ?? []) {
    if (["high", "critical"].includes(String((row as { severity: string }).severity))) {
      await admin.rpc("sec_append_audit", {
        _action: `${(row as { category: string }).category}.${(row as { action: string }).action}`,
        _payload: { event_id: (row as { id: string }).id },
        _event_id: (row as { id: string }).id,
        _actor_id: actor.id,
      });
    }
  }
  return new Response(JSON.stringify({ accepted: data?.length ?? 0 }), {
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

const RISK_BY_SEVERITY: Record<Severity, number> = {
  info: 0,
  low: 10,
  medium: 30,
  high: 60,
  critical: 90,
};

function levelForScore(score: number): Severity {
  if (score >= 80) return "critical";
  if (score >= 55) return "high";
  if (score >= 30) return "medium";
  if (score > 0) return "low";
  return "info";
}

async function detect() {
  const { data: rules, error } = await admin
    .from("sec_detection_rules")
    .select("*")
    .eq("enabled", true);
  if (error) {
    return new Response(JSON.stringify({ error: error.message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  let created = 0;
  const riskDelta = new Map<string, { score: number; reasons: string[] }>();

  for (const rule of rules ?? []) {
    const r = rule as Record<string, unknown>;
    const since = new Date(Date.now() - Number(r.window_minutes ?? 10) * 60_000).toISOString();
    const groupBy = String(r.group_by ?? "actor_id");
    let q = admin
      .from("sec_events")
      .select(`id, actor_id, ip_hash, category, action, outcome, occurred_at`)
      .gte("occurred_at", since)
      .limit(5000);
    if (r.match_category) q = q.eq("category", r.match_category as string);
    if (r.match_action) q = q.eq("action", r.match_action as string);
    if (r.match_outcome) q = q.eq("outcome", r.match_outcome as string);
    const { data: events } = await q;

    const groups = new Map<string, { count: number; ids: string[]; first: string; last: string }>();
    for (const ev of events ?? []) {
      const key = String((ev as Record<string, unknown>)[groupBy] ?? "");
      if (!key) continue;
      const g = groups.get(key) ?? {
        count: 0,
        ids: [],
        first: String((ev as { occurred_at: string }).occurred_at),
        last: String((ev as { occurred_at: string }).occurred_at),
      };
      g.count += 1;
      if (g.ids.length < 20) g.ids.push(String((ev as { id: string }).id));
      const at = String((ev as { occurred_at: string }).occurred_at);
      if (at < g.first) g.first = at;
      if (at > g.last) g.last = at;
      groups.set(key, g);
    }

    for (const [key, g] of groups) {
      if (g.count < Number(r.threshold ?? 5)) continue;
      const dedupeKey = `${r.slug}:${groupBy}:${key}`;
      const severity = clampSeverity(r.severity);
      const { error: upErr } = await admin.from("sec_detections").upsert(
        {
          rule_id: r.id,
          rule_slug: r.slug,
          dedupe_key: dedupeKey,
          title: `${r.name} | ${groupBy}=${key.slice(0, 24)}`,
          severity,
          status: "open",
          subject_type: groupBy === "actor_id" ? "user" : groupBy,
          subject_id: key,
          event_count: g.count,
          first_seen_at: g.first,
          last_seen_at: g.last,
          evidence: { event_ids: g.ids, window_minutes: r.window_minutes, threshold: r.threshold },
          updated_at: new Date().toISOString(),
        },
        { onConflict: "dedupe_key" },
      );
      if (!upErr) created += 1;

      if (groupBy === "actor_id") {
        const entry = riskDelta.get(key) ?? { score: 0, reasons: [] };
        entry.score += Number(r.risk_weight ?? 10) + RISK_BY_SEVERITY[severity] / 3;
        entry.reasons.push(String(r.slug));
        riskDelta.set(key, entry);
      }
    }
  }

  for (const [subjectId, entry] of riskDelta) {
    const score = Math.min(100, Math.round(entry.score));
    await admin.from("sec_risk_signals").upsert(
      {
        subject_type: "user",
        subject_id: subjectId,
        score,
        level: levelForScore(score),
        reasons: entry.reasons,
        decayed_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      },
      { onConflict: "subject_type,subject_id" },
    );
  }

  await admin.rpc("sec_append_audit", {
    _action: "security.detections_run",
    _payload: { detections: created, rules: rules?.length ?? 0 },
  });

  return new Response(JSON.stringify({ detections: created, rules: rules?.length ?? 0 }), {
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  try {
    const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
    const op = String(body.op ?? "ingest");
    const actor = await getActor(req);

    if (op === "ingest") {
      if (!canIngestSecurityEvents(actor.id)) {
        return new Response(JSON.stringify({ error: "unauthorized" }), {
          status: 401,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      return await ingest(req, actor, body);
    }
    if (op === "detect") {
      const cronSecret = req.headers.get("x-cron-secret");
      const allowed = actor.isAdmin || cronSecret === Deno.env.get("CRON_SECRET");
      if (!allowed) {
        return new Response(JSON.stringify({ error: "forbidden" }), {
          status: 403,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      return await detect();
    }
    return new Response(JSON.stringify({ error: "unknown op" }), {
      status: 400,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    console.error("security_center_error", err);
    return new Response(JSON.stringify({ error: (err as Error).message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
