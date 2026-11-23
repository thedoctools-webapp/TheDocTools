// Security Center SDK | client-side helpers for the sec_* security event model.
// All writes go through the `security-center` edge function (service-role only);
// reads are admin-gated by RLS.
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";

export type SecSeverity = "info" | "low" | "medium" | "high" | "critical";
export type SecStatus = "open" | "investigating" | "contained" | "resolved" | "false_positive";

export interface SecurityEventInput {
  category: string;
  action: string;
  severity?: SecSeverity;
  outcome?: "success" | "failure" | "denied" | "unknown";
  targetType?: string;
  targetId?: string;
  source?: string;
  sessionId?: string;
  deviceId?: string;
  traceId?: string;
  eventKey?: string;
  metadata?: Record<string, unknown>;
}

export interface SecurityEvent {
  id: string;
  category: string;
  action: string;
  severity: SecSeverity;
  outcome: string;
  actor_id: string | null;
  actor_type: string;
  target_type: string | null;
  target_id: string | null;
  source: string;
  ip_hash: string | null;
  country: string | null;
  user_agent: string | null;
  device_id: string | null;
  session_id: string | null;
  trace_id: string | null;
  risk_score: number;
  environment: string;
  metadata: Record<string, unknown>;
  occurred_at: string;
}

export interface DetectionRule {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  category: string;
  severity: SecSeverity;
  window_minutes: number;
  threshold: number;
  group_by: string;
  match_category: string | null;
  match_action: string | null;
  match_outcome: string | null;
  risk_weight: number;
  enabled: boolean;
}

export interface Detection {
  id: string;
  rule_slug: string;
  title: string;
  severity: SecSeverity;
  status: SecStatus;
  subject_type: string;
  subject_id: string | null;
  event_count: number;
  first_seen_at: string;
  last_seen_at: string;
  assigned_to: string | null;
  resolution_notes: string | null;
  resolved_at: string | null;
  evidence: Record<string, unknown>;
}

export interface RiskSignal {
  subject_type: string;
  subject_id: string;
  score: number;
  level: SecSeverity;
  reasons: unknown;
  updated_at: string;
}

export interface SecControl {
  id: string;
  framework: string;
  control_ref: string;
  title: string;
  description: string | null;
  owner: string | null;
  status: string;
  last_reviewed_at: string | null;
}

/** Record a security event. Never throws | telemetry must not break user flows. */
export async function recordSecurityEvent(input: SecurityEventInput): Promise<void> {
  try {
    await supabase.functions.invoke("security-center", {
      body: { op: "ingest", events: [input] },
    });
  } catch (err) {
    console.warn("security_event_failed", err);
  }
}

export async function listSecurityEvents(opts: {
  category?: string;
  severity?: SecSeverity;
  actorId?: string;
  search?: string;
  sinceHours?: number;
  limit?: number;
} = {}): Promise<SecurityEvent[]> {
  let q = supabase
    .from("sec_events")
    .select("*")
    .order("occurred_at", { ascending: false })
    .limit(opts.limit ?? 200);
  if (opts.category) q = q.eq("category", opts.category);
  if (opts.severity) q = q.eq("severity", opts.severity);
  if (opts.actorId) q = q.eq("actor_id", opts.actorId);
  if (opts.search) q = q.ilike("action", `%${opts.search}%`);
  if (opts.sinceHours) {
    q = q.gte("occurred_at", new Date(Date.now() - opts.sinceHours * 3600_000).toISOString());
  }
  const { data, error } = await q;
  if (error) throw error;
  return (data ?? []) as unknown as SecurityEvent[];
}

export async function listDetections(status?: SecStatus): Promise<Detection[]> {
  let q = supabase
    .from("sec_detections")
    .select("*")
    .order("last_seen_at", { ascending: false })
    .limit(200);
  if (status) q = q.eq("status", status);
  const { data, error } = await q;
  if (error) throw error;
  return (data ?? []) as unknown as Detection[];
}

export async function updateDetection(
  id: string,
  patch: { status?: SecStatus; assigned_to?: string | null; resolution_notes?: string },
): Promise<void> {
  const body: Database["public"]["Tables"]["sec_detections"]["Update"] = {
    ...patch,
    updated_at: new Date().toISOString(),
  };
  if (patch.status === "resolved" || patch.status === "false_positive") {
    body.resolved_at = new Date().toISOString();
  }
  const { error } = await supabase.from("sec_detections").update(body).eq("id", id);
  if (error) throw error;
}

export async function listRules(): Promise<DetectionRule[]> {
  const { data, error } = await supabase.from("sec_detection_rules").select("*").order("slug");
  if (error) throw error;
  return (data ?? []) as unknown as DetectionRule[];
}

export async function setRuleEnabled(id: string, enabled: boolean): Promise<void> {
  const { error } = await supabase.from("sec_detection_rules").update({ enabled }).eq("id", id);
  if (error) throw error;
}

export async function updateRule(id: string, patch: Partial<DetectionRule>): Promise<void> {
  const { error } = await supabase.from("sec_detection_rules").update(patch as never).eq("id", id);
  if (error) throw error;
}

export async function listRiskSignals(limit = 100): Promise<RiskSignal[]> {
  const { data, error } = await supabase
    .from("sec_risk_signals")
    .select("*")
    .order("score", { ascending: false })
    .limit(limit);
  if (error) throw error;
  return (data ?? []) as unknown as RiskSignal[];
}

export async function listControls(): Promise<SecControl[]> {
  const { data, error } = await supabase
    .from("sec_controls")
    .select("*")
    .order("framework")
    .order("control_ref");
  if (error) throw error;
  return (data ?? []) as unknown as SecControl[];
}

export async function setControlStatus(id: string, status: string): Promise<void> {
  const { error } = await supabase
    .from("sec_controls")
    .update({ status, last_reviewed_at: new Date().toISOString() })
    .eq("id", id);
  if (error) throw error;
}

/** Run correlation rules now (admin action). */
export async function runDetections(): Promise<{ detections: number } | null> {
  const { data, error } = await supabase.functions.invoke("security-center", {
    body: { op: "detect" },
  });
  if (error) throw error;
  return (data as { detections: number }) ?? null;
}

/** Verify the tamper-resistant audit chain. */
export async function verifyAuditChain(): Promise<{ checked: number; broken_seq: number | null }> {
  const { data, error } = await supabase.rpc("sec_verify_audit_chain", { _limit: 5000 });
  if (error) throw error;
  const row = Array.isArray(data) ? (data[0] as never) : (data as never);
  return (row as { checked: number; broken_seq: number | null }) ?? { checked: 0, broken_seq: null };
}

export async function listAuditChain(limit = 100) {
  const { data, error } = await supabase
    .from("sec_audit_chain")
    .select("*")
    .order("seq", { ascending: false })
    .limit(limit);
  if (error) throw error;
  return (data ?? []) as unknown as Array<{
    seq: number;
    action: string;
    actor_id: string | null;
    prev_hash: string | null;
    hash: string;
    payload: Record<string, unknown>;
    created_at: string;
  }>;
}

export function severityColor(sev: SecSeverity): string {
  switch (sev) {
    case "critical":
      return "bg-destructive text-destructive-foreground";
    case "high":
      return "bg-destructive/70 text-destructive-foreground";
    case "medium":
      return "bg-primary/70 text-primary-foreground";
    case "low":
      return "bg-muted text-muted-foreground";
    default:
      return "bg-secondary text-secondary-foreground";
  }
}
