// Volume 12 | Trust, Compliance & Data Governance service layer.
// DSR pipeline, residency, evidence store, subprocessors, legal holds.

import { supabase } from "@/integrations/supabase/client";
import { requireCan } from "@/lib/authz/can";

type Json = Record<string, unknown>;

async function audit(action: string, entity_type: string, entity_id: string, diff: Json) {
  await supabase.rpc("log_audit", {
    _action: action,
    _entity_type: entity_type,
    _entity_id: entity_id,
    _diff: diff as never,
  });
}

async function emit(event_name: string, aggregate_type: string, aggregate_id: string, payload: Json) {
  await supabase.rpc("emit_service_event", {
    _event_name: event_name,
    _aggregate_type: aggregate_type,
    _aggregate_id: aggregate_id,
    _payload: payload as never,
  });
}

/* ------------------------------------------------------------------ */
/* data subject requests                                               */
/* ------------------------------------------------------------------ */

export type DsrKind = "access" | "erasure" | "rectification" | "portability";

export const dsr = {
  async list(opts: { status?: string; limit?: number } = {}) {
    let q = ((supabase as any).from("dsr_requests") as any)
      .select("*").order("requested_at", { ascending: false })
      .limit(Math.min(opts.limit ?? 100, 500));
    if (opts.status) q = q.eq("status", opts.status);
    const { data, error } = await q;
    if (error) throw error;
    return data ?? [];
  },

  async file(input: { subject_email: string; kind: DsrKind; region?: string; notes?: string }) {
    const { data, error } = await ((supabase as any).from("dsr_requests") as any)
      .insert({ ...input, status: "pending_verification" }).select().single();
    if (error) throw error;
    await audit("compliance.dsr.file", "dsr_request", data.id, { kind: input.kind });
    await emit("compliance.dsr.filed", "dsr_request", data.id, input as Json);
    return data;
  },

  async verify(id: string) {
    const { error } = await ((supabase as any).from("dsr_requests") as any)
      .update({ status: "verified", verified_at: new Date().toISOString() }).eq("id", id);
    if (error) throw error;
    await emit("compliance.dsr.verified", "dsr_request", id, {});
  },

  async complete(id: string, summary: Json) {
    await requireCan("edit", { type: "feature_flag" });
    const { error } = await ((supabase as any).from("dsr_requests") as any)
      .update({ status: "completed", completed_at: new Date().toISOString() }).eq("id", id);
    if (error) throw error;
    await audit("compliance.dsr.complete", "dsr_request", id, summary);
    await emit("compliance.dsr.completed", "dsr_request", id, summary);
  },

  async exports(request_id: string) {
    const { data, error } = await ((supabase as any).from("dsr_exports") as any)
      .select("*").eq("request_id", request_id).order("created_at", { ascending: false });
    if (error) throw error;
    return data ?? [];
  },
};

/* ------------------------------------------------------------------ */
/* residency                                                           */
/* ------------------------------------------------------------------ */

export const residency = {
  async regions() {
    const { data, error } = await ((supabase as any).from("tenant_regions") as any)
      .select("*").order("region");
    if (error) throw error;
    return data ?? [];
  },

  async setTenantRegion(tenant_id: string, region: "us" | "eu" | "ap") {
    await requireCan("edit", { type: "feature_flag" });
    const { error } = await ((supabase as any).from("tenants") as any)
      .update({ region }).eq("id", tenant_id);
    if (error) throw error;
    await audit("compliance.residency.set", "tenant", tenant_id, { region });
    await emit("compliance.residency.set", "tenant", tenant_id, { region });
  },
};

/* ------------------------------------------------------------------ */
/* evidence store                                                      */
/* ------------------------------------------------------------------ */

export const evidence = {
  async list(control_id?: string) {
    let q = ((supabase as any).from("evidence_artifacts") as any)
      .select("*").order("collected_at", { ascending: false }).limit(200);
    if (control_id) q = q.eq("control_id", control_id);
    const { data, error } = await q;
    if (error) throw error;
    return data ?? [];
  },

  async record(input: {
    control_id: string;
    artifact_type: string;
    summary: string;
    payload?: Json;
    is_public?: boolean;
  }) {
    const { data, error } = await ((supabase as any).from("evidence_artifacts") as any)
      .insert({ ...input, collected_at: new Date().toISOString() }).select().single();
    if (error) throw error;
    await emit("compliance.evidence.recorded", "evidence_artifact", data.id, {
      control_id: input.control_id,
    });
    return data;
  },
};

/* ------------------------------------------------------------------ */
/* subprocessors & DPA                                                 */
/* ------------------------------------------------------------------ */

export const subprocessors = {
  async list() {
    const { data, error } = await ((supabase as any).from("subprocessors") as any)
      .select("*").order("name");
    if (error) throw error;
    return data ?? [];
  },

  async add(input: {
    name: string;
    purpose: string;
    region: string;
    website?: string;
    notice_scheduled_at: string;
  }) {
    await requireCan("edit", { type: "feature_flag" });
    const { data, error } = await ((supabase as any).from("subprocessors") as any)
      .insert(input).select().single();
    if (error) throw error;
    await audit("compliance.subprocessor.add", "subprocessor", data.id, input as Json);
    await emit("compliance.subprocessor.added", "subprocessor", data.id, input as Json);
    return data;
  },

  async remove(id: string) {
    await requireCan("edit", { type: "feature_flag" });
    const { error } = await (supabase as any).from("subprocessors").delete().eq("id", id);
    if (error) throw error;
    await audit("compliance.subprocessor.remove", "subprocessor", id, {});
  },
};

/* ------------------------------------------------------------------ */
/* legal holds                                                         */
/* ------------------------------------------------------------------ */

export const legal_holds = {
  async list(active_only = true) {
    let q = ((supabase as any).from("legal_holds") as any)
      .select("*").order("created_at", { ascending: false });
    if (active_only) q = q.is("released_at", null);
    const { data, error } = await q;
    if (error) throw error;
    return data ?? [];
  },

  async place(input: { scope: string; subject_id?: string; reason: string; citation?: string }) {
    await requireCan("edit", { type: "feature_flag" });
    const { data, error } = await ((supabase as any).from("legal_holds") as any)
      .insert(input).select().single();
    if (error) throw error;
    await audit("compliance.legal_hold.place", "legal_hold", data.id, input as Json);
    await emit("compliance.legal_hold.placed", "legal_hold", data.id, input as Json);
    return data;
  },

  async release(id: string, reason: string) {
    await requireCan("edit", { type: "feature_flag" });
    const { error } = await ((supabase as any).from("legal_holds") as any)
      .update({ released_at: new Date().toISOString(), release_reason: reason })
      .eq("id", id);
    if (error) throw error;
    await audit("compliance.legal_hold.release", "legal_hold", id, { reason });
    await emit("compliance.legal_hold.released", "legal_hold", id, { reason });
  },
};

/* ------------------------------------------------------------------ */
/* public trust snapshot                                               */
/* ------------------------------------------------------------------ */

export const trust = {
  async snapshot() {
    const [pub_evidence, subs] = await Promise.all([
      ((supabase as any).from("evidence_artifacts") as any)
        .select("control_id, summary, collected_at")
        .eq("is_public", true)
        .order("collected_at", { ascending: false })
        .limit(50),
      ((supabase as any).from("subprocessors") as any)
        .select("name, purpose, region, website").order("name"),
    ]);
    if (pub_evidence.error) throw pub_evidence.error;
    if (subs.error) throw subs.error;
    return {
      evidence: pub_evidence.data ?? [],
      subprocessors: subs.data ?? [],
      generated_at: new Date().toISOString(),
    };
  },
};
