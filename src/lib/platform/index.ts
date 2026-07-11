// Volume 9 | Platform Operations service layer.
// Feature flags, env config, service health, outbox worker, incidents.
// Reads rely on RLS; writes go through requireCan + audit + emit.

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
/* feature flags                                                       */
/* ------------------------------------------------------------------ */

export const flags = {
  async list() {
    const { data, error } = await supabase
      .from("feature_flags")
      .select("*")
      .is("deleted_at", null)
      .order("key");
    if (error) throw error;
    return data ?? [];
  },

  async evaluate(key: string, opts: { user_id?: string; workspace_id?: string } = {}) {
    const { data, error } = await supabase.rpc("evaluate_flag", {
      _key: key,
      _user_id: opts.user_id ?? null,
      _workspace_id: opts.workspace_id ?? null,
    } as never);
    if (error) throw error;
    return data as boolean;
  },

  async upsert(input: { key: string; description?: string; rollout_strategy: Json }) {
    await requireCan("edit", { type: "feature_flag" });
    const { data: before } = await (supabase.from("feature_flags") as any)
      .select("*").eq("key", input.key).maybeSingle();
    const { data, error } = await (supabase.from("feature_flags") as any)
      .upsert(input, { onConflict: "key" }).select().single();
    if (error) throw error;
    await audit("platform.flag.upsert", "feature_flag", input.key, { before, after: data });
    await emit("platform.flag.changed", "feature_flag", input.key, { rollout: input.rollout_strategy });
    return data;
  },

  async setOverride(input: {
    flag_key: string;
    user_id?: string;
    workspace_id?: string;
    value: boolean;
  }) {
    await requireCan("edit", { type: "feature_flag" });
    const { error } = await (supabase.from("feature_flag_overrides") as any).upsert({
      flag_key: input.flag_key,
      user_id: input.user_id ?? null,
      workspace_id: input.workspace_id ?? null,
      value: input.value,
    });
    if (error) throw error;
    await audit("platform.flag.override", "feature_flag", input.flag_key, input as Json);
    await emit("platform.flag.changed", "feature_flag", input.flag_key, input as Json);
  },
};

/* ------------------------------------------------------------------ */
/* env config                                                          */
/* ------------------------------------------------------------------ */

export const env_config = {
  async list(environment: string = "all") {
    const { data, error } = await supabase.rpc("list_env_configs", { _environment: environment });
    if (error) throw error;
    return data ?? [];
  },

  async get(key: string, environment: string = "all") {
    const { data, error } = await supabase.rpc("get_env_config", {
      _key: key,
      _environment: environment,
    });
    if (error) throw error;
    return data;
  },

  async set(input: {
    key: string;
    value: Json;
    environment?: string;
    is_public?: boolean;
    is_secret?: boolean;
    category?: string;
  }) {
    await requireCan("edit", { type: "feature_flag" });
    const row = { environment: "all", ...input };
    const { data: before } = await (supabase.from("site_settings") as any)
      .select("*").eq("key", input.key).maybeSingle();
    const { data, error } = await (supabase.from("site_settings") as any)
      .upsert(row, { onConflict: "key,environment" }).select().single();
    if (error) throw error;
    await audit("platform.env_config.set", "site_setting", input.key, { before, after: data });
    return data;
  },
};

/* ------------------------------------------------------------------ */
/* service health                                                      */
/* ------------------------------------------------------------------ */

export const health = {
  async snapshot() {
    const { data, error } = await supabase.rpc("get_public_status_snapshot");
    if (error) throw error;
    return data;
  },

  async slos() {
    const { data, error } = await supabase
      .from("service_slos")
      .select("*")
      .order("service_name");
    if (error) throw error;
    return data ?? [];
  },

  async alerts(status: "open" | "acknowledged" | "resolved" = "open", limit = 50) {
    const { data, error } = await supabase
      .from("service_alert_events")
      .select("*")
      .eq("status", status)
      .order("created_at", { ascending: false })
      .limit(Math.min(limit, 200));
    if (error) throw error;
    return data ?? [];
  },

  async ackAlert(id: string) {
    await requireCan("edit", { type: "feature_flag" });
    const { error } = await (supabase.from("service_alert_events") as any)
      .update({ status: "acknowledged", acknowledged_at: new Date().toISOString() })
      .eq("id", id);
    if (error) throw error;
    await audit("platform.alert.ack", "service_alert_event", id, {});
  },

  async resolveAlert(id: string, note?: string) {
    await requireCan("edit", { type: "feature_flag" });
    const { error } = await (supabase.from("service_alert_events") as any)
      .update({ status: "resolved", resolved_at: new Date().toISOString(), resolution_note: note ?? null })
      .eq("id", id);
    if (error) throw error;
    await audit("platform.alert.resolve", "service_alert_event", id, { note });
  },

  async recentErrors(limit = 50) {
    const { data, error } = await supabase.rpc("recent_critical_errors", { _limit: limit });
    if (error) throw error;
    return data ?? [];
  },
};

/* ------------------------------------------------------------------ */
/* outbox                                                              */
/* ------------------------------------------------------------------ */

export const outbox = {
  async list(status: "pending" | "in_flight" | "dispatched" | "failed" = "failed", limit = 50) {
    const { data, error } = await supabase
      .from("outbox_events")
      .select("id, topic, status, attempts, last_error, next_attempt_at, created_at")
      .eq("status", status)
      .order("created_at", { ascending: false })
      .limit(Math.min(limit, 200));
    if (error) throw error;
    return data ?? [];
  },

  async depth() {
    const { count, error } = await supabase
      .from("outbox_events")
      .select("id", { count: "exact", head: true })
      .eq("status", "pending");
    if (error) throw error;
    return count ?? 0;
  },

  async replay(id: string) {
    await requireCan("edit", { type: "feature_flag" });
    const { error } = await (supabase.from("outbox_events") as any)
      .update({ status: "pending", next_attempt_at: new Date().toISOString(), last_error: null })
      .eq("id", id);
    if (error) throw error;
    await audit("platform.outbox.replay", "outbox_event", id, {});
    await emit("platform.outbox.replay", "outbox_event", id, {});
  },

  async markFailed(id: string, error_message: string) {
    const { error } = await supabase.rpc("mark_outbox_failed", { _id: id, _error: error_message });
    if (error) throw error;
  },
};

/* ------------------------------------------------------------------ */
/* retention                                                           */
/* ------------------------------------------------------------------ */

export const retention = {
  async run() {
    await requireCan("edit", { type: "feature_flag" });
    const { data, error } = await supabase.rpc("run_data_retention");
    if (error) throw error;
    return data;
  },
};
