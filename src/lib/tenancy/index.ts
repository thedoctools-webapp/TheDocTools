// Volume 10 | Multi-tenancy & DR service layer.
// Tenants, domains, themes, SSO configs, DR drills.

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
/* tenants                                                             */
/* ------------------------------------------------------------------ */

export const tenants = {
  async current() {
    const { data, error } = await supabase.rpc("current_tenant_id");
    if (error) throw error;
    return data as string | null;
  },

  async list() {
    const { data, error } = await supabase
      .from("tenants")
      .select("*")
      .order("created_at", { ascending: false });
    if (error) throw error;
    return data ?? [];
  },

  async get(id: string) {
    const { data, error } = await supabase.from("tenants").select("*").eq("id", id).maybeSingle();
    if (error) throw error;
    return data;
  },

  async upsert(input: { id?: string; slug: string; name: string; status?: string }) {
    await requireCan("edit", { type: "feature_flag" });
    const { data: before } = input.id
      ? await (supabase.from("tenants") as any).select("*").eq("id", input.id).maybeSingle()
      : { data: null };
    const { data, error } = await (supabase.from("tenants") as any)
      .upsert(input, { onConflict: "slug" })
      .select()
      .single();
    if (error) throw error;
    await audit("platform.tenant.upsert", "tenant", data.id, { before, after: data });
    await emit("platform.tenant.upsert", "tenant", data.id, { slug: input.slug });
    return data;
  },
};

/* ------------------------------------------------------------------ */
/* domains                                                             */
/* ------------------------------------------------------------------ */

export const domains = {
  async list(tenant_id: string) {
    const { data, error } = await supabase
      .from("tenant_domains")
      .select("*")
      .eq("tenant_id", tenant_id)
      .order("created_at", { ascending: false });
    if (error) throw error;
    return data ?? [];
  },

  async add(input: { tenant_id: string; host: string }) {
    await requireCan("edit", { type: "feature_flag" });
    const { data, error } = await (supabase.from("tenant_domains") as any)
      .insert(input)
      .select()
      .single();
    if (error) throw error;
    await audit("platform.domain.add", "tenant_domain", data.id, input as Json);
    await emit("platform.domain.add", "tenant_domain", data.id, input as Json);
    return data;
  },

  async verify(id: string) {
    await requireCan("edit", { type: "feature_flag" });
    const { error } = await (supabase.from("tenant_domains") as any)
      .update({ verified_at: new Date().toISOString() })
      .eq("id", id);
    if (error) throw error;
    await audit("platform.domain.verify", "tenant_domain", id, {});
  },

  async remove(id: string) {
    await requireCan("edit", { type: "feature_flag" });
    const { error } = await supabase.from("tenant_domains").delete().eq("id", id);
    if (error) throw error;
    await audit("platform.domain.remove", "tenant_domain", id, {});
  },
};

/* ------------------------------------------------------------------ */
/* themes                                                              */
/* ------------------------------------------------------------------ */

export const themes = {
  async get(tenant_id: string) {
    const { data, error } = await supabase
      .from("tenant_themes")
      .select("*")
      .eq("tenant_id", tenant_id)
      .maybeSingle();
    if (error) throw error;
    return data;
  },

  async upsert(input: { tenant_id: string; tokens: Json; logo_asset_id?: string; favicon_asset_id?: string }) {
    await requireCan("edit", { type: "feature_flag" });
    const { data, error } = await (supabase.from("tenant_themes") as any)
      .upsert(input, { onConflict: "tenant_id" })
      .select()
      .single();
    if (error) throw error;
    await audit("platform.theme.upsert", "tenant_theme", input.tenant_id, { after: data });
    return data;
  },
};

/* ------------------------------------------------------------------ */
/* orgs                                                                */
/* ------------------------------------------------------------------ */

export const orgs = {
  async list() {
    const { data, error } = await supabase.from("orgs").select("*").order("created_at", { ascending: false });
    if (error) throw error;
    return data ?? [];
  },

  async members(org_id: string) {
    const { data, error } = await supabase
      .from("org_memberships")
      .select("*")
      .eq("org_id", org_id);
    if (error) throw error;
    return data ?? [];
  },

  async isMember(user_id: string, org_id: string) {
    const { data, error } = await supabase.rpc("is_org_member", { _user: user_id, _org: org_id } as never);
    if (error) throw error;
    return data as boolean;
  },
};

/* ------------------------------------------------------------------ */
/* sso                                                                 */
/* ------------------------------------------------------------------ */

export const sso = {
  async list(tenant_id: string) {
    const { data, error } = await (supabase.from("sso_configurations") as any)
      .select("*")
      .eq("tenant_id", tenant_id);
    if (error) throw error;
    return data ?? [];
  },

  async upsert(input: {
    tenant_id: string;
    protocol: "saml" | "oidc";
    config: Json;
    attribute_mapping?: Json;
    enabled?: boolean;
  }) {
    await requireCan("edit", { type: "feature_flag" });
    const { data, error } = await (supabase.from("sso_configurations") as any)
      .upsert(input)
      .select()
      .single();
    if (error) throw error;
    await audit("platform.sso.upsert", "sso_configuration", data.id, { after: data as Json });
    await emit("platform.sso.upsert", "sso_configuration", data.id, { protocol: input.protocol });
    return data;
  },
};

/* ------------------------------------------------------------------ */
/* dr                                                                  */
/* ------------------------------------------------------------------ */

export const dr = {
  async lastDrill() {
    const { data, error } = await (supabase.from("service_logs") as any)
      .select("*")
      .eq("name", "dr.drill")
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (error) throw error;
    return data;
  },

  async recordDrill(input: { outcome: "ok" | "degraded" | "failed"; rpo_seconds: number; rto_seconds: number; notes?: string }) {
    await requireCan("edit", { type: "feature_flag" });
    const { data, error } = await (supabase.from("service_logs") as any)
      .insert({
        name: "dr.drill",
        level: input.outcome === "ok" ? "info" : "warn",
        message: `DR drill ${input.outcome}`,
        meta: input as Json,
      })
      .select()
      .single();
    if (error) throw error;
    await audit("platform.dr.drill", "service_log", data.id, input as Json);
    await emit("platform.dr.drill", "service_log", data.id, input as Json);
    return data;
  },
};
