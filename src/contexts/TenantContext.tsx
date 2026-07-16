// Phase 4 | Multi-tenant white-label context. Resolves the current tenant
// from the request host via `tenant_domains` and injects theme CSS variables
// so a single build serves branded shells per enterprise customer.
import { createContext, useContext, useEffect, useState, ReactNode } from "react";
import { supabase } from "@/integrations/supabase/client";

export interface TenantTheme {
  primary_color: string | null;
  accent_color: string | null;
  background_color: string | null;
  logo_url: string | null;
  favicon_url: string | null;
  font_pair: string | null;
  css_overrides: string | null;
}

export interface Tenant {
  id: string;
  slug: string;
  name: string;
  plan: string | null;
  status: string;
  theme: TenantTheme | null;
}

interface TenantContextValue {
  tenant: Tenant | null;
  loading: boolean;
  isDefault: boolean;
}

const DEFAULT_TENANT_SLUG = "doctools";

const DEFAULT_TENANT: Tenant = {
  id: "default-doctools",
  slug: DEFAULT_TENANT_SLUG,
  name: "DocTools",
  plan: "enterprise",
  status: "active",
  theme: null,
};

function isFirstPartyRuntimeHost(host: string) {
  return (
    host === "localhost" ||
    host === "127.0.0.1" ||
    host === "thedoctools.lovable.app" ||
    host.endsWith(".lovable.app") ||
    host.endsWith(".lovableproject.com")
  );
}

const TenantContext = createContext<TenantContextValue>({
  tenant: null,
  loading: true,
  isDefault: true,
});

function hexToHslTriplet(hex: string): string | null {
  const m = /^#?([a-f0-9]{6})$/i.exec(hex.trim());
  if (!m) return null;
  const n = parseInt(m[1], 16);
  const r = ((n >> 16) & 255) / 255;
  const g = ((n >> 8) & 255) / 255;
  const b = (n & 255) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  let h = 0;
  let s = 0;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r: h = ((g - b) / d + (g < b ? 6 : 0)) * 60; break;
      case g: h = ((b - r) / d + 2) * 60; break;
      default: h = ((r - g) / d + 4) * 60;
    }
  }
  return `${Math.round(h)} ${Math.round(s * 100)}% ${Math.round(l * 100)}%`;
}

function applyTheme(theme: TenantTheme | null) {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  if (theme?.primary_color) {
    const hsl = hexToHslTriplet(theme.primary_color);
    if (hsl) root.style.setProperty("--primary", hsl);
  }
  if (theme?.accent_color) {
    const hsl = hexToHslTriplet(theme.accent_color);
    if (hsl) root.style.setProperty("--accent", hsl);
  }
  if (theme?.background_color) {
    const hsl = hexToHslTriplet(theme.background_color);
    if (hsl) root.style.setProperty("--background", hsl);
  }
  if (theme?.favicon_url) {
    let link = document.querySelector<HTMLLinkElement>("link[rel~='icon']");
    if (!link) {
      link = document.createElement("link");
      link.rel = "icon";
      document.head.appendChild(link);
    }
    link.href = theme.favicon_url;
  }
  if (theme?.css_overrides) {
    let style = document.getElementById("tenant-css-overrides") as HTMLStyleElement | null;
    if (!style) {
      style = document.createElement("style");
      style.id = "tenant-css-overrides";
      document.head.appendChild(style);
    }
    style.textContent = theme.css_overrides;
  }
}

export function TenantProvider({ children }: { children: ReactNode }) {
  const [tenant, setTenant] = useState<Tenant | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;

    async function resolve() {
      try {
        const host = typeof window !== "undefined" ? window.location.hostname : "";
        if (!host || isFirstPartyRuntimeHost(host)) {
          if (!cancelled) {
            setTenant(DEFAULT_TENANT);
            applyTheme(null);
          }
          return;
        }

        // 1) exact custom-domain match via tenant_domains
        let tenantId: string | null = null;
        const { data: dom } = await supabase
          .from("tenant_domains")
          .select("tenant_id, is_verified")
          .eq("domain", host)
          .maybeSingle();
        if (dom?.is_verified) tenantId = dom.tenant_id;

        // 2) fallback to default tenant slug
        const query = supabase.from("tenants").select("id, slug, name, plan, status");
        const { data: row } = tenantId
          ? await query.eq("id", tenantId).maybeSingle()
          : await query.eq("slug", DEFAULT_TENANT_SLUG).maybeSingle();

        if (!row) {
          if (!cancelled) setTenant(DEFAULT_TENANT);
          return;
        }

        const { data: theme } = await supabase
          .from("tenant_themes")
          .select("primary_color, accent_color, background_color, logo_url, favicon_url, font_pair, css_overrides")
          .eq("tenant_id", row.id)
          .maybeSingle();

        if (cancelled) return;
        const resolved: Tenant = { ...row, theme: theme ?? null };
        setTenant(resolved);
        applyTheme(resolved.theme);
      } catch {
        if (!cancelled) {
          setTenant(DEFAULT_TENANT);
          applyTheme(null);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void resolve();
    return () => { cancelled = true; };
  }, []);

  return (
    <TenantContext.Provider
      value={{ tenant, loading, isDefault: !tenant || tenant.slug === DEFAULT_TENANT_SLUG }}
    >
      {children}
    </TenantContext.Provider>
  );
}

export function useTenant() {
  return useContext(TenantContext);
}
