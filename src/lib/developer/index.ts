// Volume 11 | Developer Platform service layer.
// API keys, webhooks, OAuth applications, marketplace listings.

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
/* api keys                                                            */
/* ------------------------------------------------------------------ */

export const api_keys = {
  async list() {
    const { data, error } = await (supabase.from("api_keys") as any)
      .select("id, name, prefix, scopes, last_used_at, expires_at, revoked_at, created_at")
      .order("created_at", { ascending: false });
    if (error) throw error;
    return data ?? [];
  },

  async create(input: { name: string; scopes: string[]; expires_at?: string }) {
    const { data, error } = await (supabase.from("api_keys") as any)
      .insert(input).select().single();
    if (error) throw error;
    await audit("developer.api_key.create", "api_key", data.id, { name: input.name, scopes: input.scopes });
    await emit("developer.api_key.create", "api_key", data.id, { scopes: input.scopes });
    return data;
  },

  async revoke(id: string) {
    const { error } = await (supabase.from("api_keys") as any)
      .update({ revoked_at: new Date().toISOString() }).eq("id", id);
    if (error) throw error;
    await audit("developer.api_key.revoke", "api_key", id, {});
    await emit("developer.api_key.revoke", "api_key", id, {});
  },

  async scopes() {
    const { data, error } = await supabase.from("api_scopes").select("*").order("slug");
    if (error) throw error;
    return data ?? [];
  },

  async requestLogs(opts: { key_id?: string; limit?: number } = {}) {
    let q = (supabase.from("api_request_logs") as any)
      .select("*").order("created_at", { ascending: false })
      .limit(Math.min(opts.limit ?? 100, 500));
    if (opts.key_id) q = q.eq("api_key_id", opts.key_id);
    const { data, error } = await q;
    if (error) throw error;
    return data ?? [];
  },
};

/* ------------------------------------------------------------------ */
/* webhooks                                                            */
/* ------------------------------------------------------------------ */

export const webhooks = {
  async list(workspace_id?: string) {
    let q = (supabase.from("webhooks") as any).select("*").order("created_at", { ascending: false });
    if (workspace_id) q = q.eq("workspace_id", workspace_id);
    const { data, error } = await q;
    if (error) throw error;
    return data ?? [];
  },

  async create(input: { url: string; event_types: string[]; workspace_id?: string; secret?: string }) {
    const { data, error } = await (supabase.from("webhooks") as any)
      .insert({ ...input, enabled: true }).select().single();
    if (error) throw error;
    await audit("developer.webhook.create", "webhook", data.id, { url: input.url, events: input.event_types });
    await emit("developer.webhook.create", "webhook", data.id, { url: input.url });
    return data;
  },

  async setEnabled(id: string, enabled: boolean) {
    const { error } = await (supabase.from("webhooks") as any).update({ enabled }).eq("id", id);
    if (error) throw error;
    await audit("developer.webhook.toggle", "webhook", id, { enabled });
  },

  async remove(id: string) {
    const { error } = await supabase.from("webhooks").delete().eq("id", id);
    if (error) throw error;
    await audit("developer.webhook.remove", "webhook", id, {});
  },

  async deliveries(webhook_id: string, limit = 50) {
    const { data, error } = await (supabase.from("webhook_deliveries") as any)
      .select("*").eq("webhook_id", webhook_id)
      .order("created_at", { ascending: false })
      .limit(Math.min(limit, 200));
    if (error) throw error;
    return data ?? [];
  },
};

/* ------------------------------------------------------------------ */
/* oauth applications                                                  */
/* ------------------------------------------------------------------ */

export const oauth_apps = {
  async list() {
    const { data, error } = await (supabase.from("developer_applications") as any)
      .select("*").order("created_at", { ascending: false });
    if (error) throw error;
    return data ?? [];
  },

  async register(input: {
    name: string;
    redirect_uris: string[];
    scopes: string[];
    description?: string;
    homepage_url?: string;
  }) {
    const { data, error } = await (supabase.from("developer_applications") as any)
      .insert({ ...input, status: "pending_review" }).select().single();
    if (error) throw error;
    await audit("developer.oauth_app.register", "developer_application", data.id, { name: input.name });
    await emit("developer.oauth_app.register", "developer_application", data.id, {});
    return data;
  },

  async approve(id: string) {
    await requireCan("edit", { type: "feature_flag" });
    const { error } = await (supabase.from("developer_applications") as any)
      .update({ status: "approved", approved_at: new Date().toISOString() }).eq("id", id);
    if (error) throw error;
    await audit("developer.oauth_app.approve", "developer_application", id, {});
    await emit("developer.oauth_app.approve", "developer_application", id, {});
  },
};

/* ------------------------------------------------------------------ */
/* marketplace                                                         */
/* ------------------------------------------------------------------ */

export const marketplace = {
  async listings(opts: { status?: string; limit?: number } = {}) {
    let q = (supabase.from("marketplace_listings") as any)
      .select("*").order("created_at", { ascending: false })
      .limit(Math.min(opts.limit ?? 50, 200));
    if (opts.status) q = q.eq("status", opts.status);
    const { data, error } = await q;
    if (error) throw error;
    return data ?? [];
  },

  async getListing(slug: string) {
    const { data, error } = await (supabase.from("marketplace_listings") as any)
      .select("*, listing_versions(*), listing_reviews(*)").eq("slug", slug).maybeSingle();
    if (error) throw error;
    return data;
  },

  async publishVersion(input: {
    listing_id: string;
    version: string;
    changelog?: string;
    manifest: Json;
  }) {
    const { data, error } = await (supabase.from("listing_versions") as any)
      .insert(input).select().single();
    if (error) throw error;
    await audit("marketplace.listing.publish", "listing_version", data.id, { version: input.version });
    await emit("marketplace.listing.publish", "listing_version", data.id, input as Json);
    return data;
  },

  async install(input: { listing_id: string; workspace_id: string; scopes: string[] }) {
    const { data, error } = await (supabase.from("listing_installs") as any)
      .insert(input).select().single();
    if (error) throw error;
    await audit("marketplace.listing.install", "listing_install", data.id, input as Json);
    await emit("marketplace.listing.install", "listing_install", data.id, input as Json);
    return data;
  },

  async uninstall(id: string) {
    const { error } = await supabase.from("listing_installs").delete().eq("id", id);
    if (error) throw error;
    await audit("marketplace.listing.uninstall", "listing_install", id, {});
  },

  async review(input: { listing_id: string; rating: number; body?: string }) {
    const { data, error } = await (supabase.from("listing_reviews") as any)
      .insert(input).select().single();
    if (error) throw error;
    return data;
  },
};

/* ------------------------------------------------------------------ */
/* developers                                                          */
/* ------------------------------------------------------------------ */

export const developers = {
  async me() {
    const { data, error } = await (supabase.from("developers") as any)
      .select("*").maybeSingle();
    if (error) throw error;
    return data;
  },

  async payouts(limit = 50) {
    const { data, error } = await (supabase.from("developer_payouts") as any)
      .select("*").order("period_start", { ascending: false })
      .limit(Math.min(limit, 200));
    if (error) throw error;
    return data ?? [];
  },
};
