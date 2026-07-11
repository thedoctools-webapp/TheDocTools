// Volume 7 | Admin service layer.
// Thin, typed modules. Each write path calls requireCan -> log_audit ->
// emit_service_event. Reads rely on RLS (has_role(auth.uid(),'admin')).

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
/* users                                                               */
/* ------------------------------------------------------------------ */

export const users = {
  async list(opts: { search?: string; limit?: number; cursor?: string } = {}) {
    let q = supabase
      .from("profiles")
      .select("id, email, full_name, avatar_url, created_at")
      .order("created_at", { ascending: false })
      .limit(Math.min(opts.limit ?? 25, 100));
    if (opts.search) q = q.ilike("email", `%${opts.search}%`);
    if (opts.cursor) q = q.lt("created_at", opts.cursor);
    const { data, error } = await q;
    if (error) throw error;
    return data ?? [];
  },

  async setRole(user_id: string, role: "admin" | "moderator" | "user") {
    await requireCan("edit", { type: "user", id: user_id });
    const { data: before } = await supabase.from("user_roles").select("role").eq("user_id", user_id);
    const { error } = await supabase
      .from("user_roles")
      .upsert({ user_id, role } as never, { onConflict: "user_id,role" });
    if (error) throw error;
    await audit("admin.user.set_role", "user", user_id, { before, after: { role } });
    await emit("admin.user.set_role", "user", user_id, { role });
  },
};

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

  async upsert(input: { key: string; description?: string; rollout_strategy: Json }) {
    await requireCan("edit", { type: "feature_flag" });
    const { data: before } = await (supabase
      .from("feature_flags") as any).select("*").eq("key", input.key).maybeSingle();
    const { data, error } = await (supabase
      .from("feature_flags") as any)
      .upsert(input, { onConflict: "key" })
      .select()
      .single();
    if (error) throw error;
    await audit("admin.flag.upsert", "feature_flag", input.key, { before, after: data });
    await emit("admin.flag.upsert", "feature_flag", input.key, { rollout: input.rollout_strategy });
    return data;
  },
};

/* ------------------------------------------------------------------ */
/* audit logs                                                          */
/* ------------------------------------------------------------------ */

export const audit_logs = {
  async query(opts: {
    actor?: string;
    entity_type?: string;
    from?: string;
    to?: string;
    limit?: number;
  } = {}) {
    let q = supabase
      .from("audit_logs")
      .select("id, actor_id, action, entity_type, entity_id, diff, created_at")
      .order("created_at", { ascending: false })
      .limit(Math.min(opts.limit ?? 50, 500));
    if (opts.actor) q = q.eq("actor_id", opts.actor);
    if (opts.entity_type) q = q.eq("entity_type", opts.entity_type);
    if (opts.from) q = q.gte("created_at", opts.from);
    if (opts.to) q = q.lte("created_at", opts.to);
    const { data, error } = await q;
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

  async replay(id: string) {
    await requireCan("edit", { type: "feature_flag" }); // admin-only slug
    const { error } = await supabase
      .from("outbox_events")
      .update({ status: "pending", next_attempt_at: new Date().toISOString(), last_error: null } as never)
      .eq("id", id);
    if (error) throw error;
    await audit("admin.outbox.replay", "outbox_event", id, { requested_at: new Date().toISOString() });
    await emit("admin.outbox.replay", "outbox_event", id, {});
  },
};

/* ------------------------------------------------------------------ */
/* health                                                              */
/* ------------------------------------------------------------------ */

export const health = {
  async snapshot() {
    const { data, error } = await supabase.rpc("get_public_status_snapshot");
    if (error) throw error;
    return data;
  },
};
