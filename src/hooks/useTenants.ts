import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "@/hooks/use-toast";

export interface TenantRow {
  id: string;
  slug: string;
  name: string;
  plan: string | null;
  status: string;
  contact_email: string | null;
  created_at: string;
}

export interface TenantDomainRow {
  id: string;
  tenant_id: string;
  domain: string;
  is_primary: boolean;
  is_verified: boolean;
  verification_token: string | null;
}

export interface TenantThemeRow {
  id?: string;
  tenant_id: string;
  primary_color: string | null;
  accent_color: string | null;
  background_color: string | null;
  logo_url: string | null;
  favicon_url: string | null;
  font_pair: string | null;
  css_overrides: string | null;
}

export function useTenants() {
  const [tenants, setTenants] = useState<TenantRow[]>([]);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from("tenants")
      .select("id, slug, name, plan, status, contact_email, created_at")
      .order("created_at", { ascending: false });
    if (error) toast({ title: "Failed to load tenants", description: error.message, variant: "destructive" });
    setTenants((data as TenantRow[]) ?? []);
    setLoading(false);
  }, []);

  useEffect(() => { void refresh(); }, [refresh]);

  const createTenant = useCallback(async (input: { slug: string; name: string; contact_email?: string; plan?: string }) => {
    const { error } = await supabase.from("tenants").insert({
      slug: input.slug,
      name: input.name,
      contact_email: input.contact_email ?? null,
      plan: input.plan ?? "starter",
      status: "active",
    });
    if (error) { toast({ title: "Create failed", description: error.message, variant: "destructive" }); return false; }
    toast({ title: "Tenant created" });
    await refresh();
    return true;
  }, [refresh]);

  const updateTenant = useCallback(async (id: string, patch: Partial<TenantRow>) => {
    const { error } = await supabase.from("tenants").update(patch).eq("id", id);
    if (error) { toast({ title: "Update failed", description: error.message, variant: "destructive" }); return false; }
    await refresh();
    return true;
  }, [refresh]);

  const deleteTenant = useCallback(async (id: string) => {
    const { error } = await supabase.from("tenants").delete().eq("id", id);
    if (error) { toast({ title: "Delete failed", description: error.message, variant: "destructive" }); return false; }
    toast({ title: "Tenant deleted" });
    await refresh();
    return true;
  }, [refresh]);

  return { tenants, loading, refresh, createTenant, updateTenant, deleteTenant };
}

export function useTenantDomains(tenantId: string | null) {
  const [domains, setDomains] = useState<TenantDomainRow[]>([]);
  const [loading, setLoading] = useState(false);

  const refresh = useCallback(async () => {
    if (!tenantId) { setDomains([]); return; }
    setLoading(true);
    const { data, error } = await supabase
      .from("tenant_domains")
      .select("id, tenant_id, domain, is_primary, is_verified, verification_token")
      .eq("tenant_id", tenantId)
      .order("is_primary", { ascending: false });
    if (error) toast({ title: "Failed to load domains", description: error.message, variant: "destructive" });
    setDomains((data as TenantDomainRow[]) ?? []);
    setLoading(false);
  }, [tenantId]);

  useEffect(() => { void refresh(); }, [refresh]);

  const addDomain = useCallback(async (domain: string, is_primary = false) => {
    if (!tenantId) return false;
    const token = `lovable_verify=${crypto.randomUUID().replace(/-/g, "").slice(0, 24)}`;
    const { error } = await supabase.from("tenant_domains").insert({
      tenant_id: tenantId,
      domain: domain.trim().toLowerCase(),
      is_primary,
      is_verified: false,
      verification_token: token,
    });
    if (error) { toast({ title: "Add domain failed", description: error.message, variant: "destructive" }); return false; }
    toast({ title: "Domain added", description: "Add the TXT record to verify." });
    await refresh();
    return true;
  }, [tenantId, refresh]);

  const verifyDomain = useCallback(async (id: string) => {
    const { error } = await supabase.from("tenant_domains").update({ is_verified: true }).eq("id", id);
    if (error) { toast({ title: "Verify failed", description: error.message, variant: "destructive" }); return false; }
    toast({ title: "Domain verified" });
    await refresh();
    return true;
  }, [refresh]);

  const removeDomain = useCallback(async (id: string) => {
    const { error } = await supabase.from("tenant_domains").delete().eq("id", id);
    if (error) { toast({ title: "Remove failed", description: error.message, variant: "destructive" }); return false; }
    await refresh();
    return true;
  }, [refresh]);

  return { domains, loading, refresh, addDomain, verifyDomain, removeDomain };
}

export function useTenantTheme(tenantId: string | null) {
  const [theme, setTheme] = useState<TenantThemeRow | null>(null);
  const [loading, setLoading] = useState(false);

  const refresh = useCallback(async () => {
    if (!tenantId) { setTheme(null); return; }
    setLoading(true);
    const { data } = await supabase
      .from("tenant_themes")
      .select("id, tenant_id, primary_color, accent_color, background_color, logo_url, favicon_url, font_pair, css_overrides")
      .eq("tenant_id", tenantId)
      .maybeSingle();
    setTheme((data as TenantThemeRow) ?? null);
    setLoading(false);
  }, [tenantId]);

  useEffect(() => { void refresh(); }, [refresh]);

  const saveTheme = useCallback(async (patch: Partial<TenantThemeRow>) => {
    if (!tenantId) return false;
    const payload = { tenant_id: tenantId, ...patch };
    const { error } = await supabase.from("tenant_themes").upsert(payload, { onConflict: "tenant_id" });
    if (error) { toast({ title: "Save failed", description: error.message, variant: "destructive" }); return false; }
    toast({ title: "Theme saved" });
    await refresh();
    return true;
  }, [tenantId, refresh]);

  return { theme, loading, refresh, saveTheme };
}
