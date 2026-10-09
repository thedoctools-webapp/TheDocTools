// Reads public plans from the database and maps them to the pricing page shape.
// Yearly price = 12 months with the advertised 20% discount.
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

export interface Plan {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  price_monthly_cents: number;
  price_yearly_cents: number;
  currency: string;
  is_public: boolean;
  sort_order: number;
  trial_days: number;
}

export interface Feature {
  id: string;
  slug: string;
  name: string;
  unit: string | null;
}

export interface PlanFeature {
  plan_id: string;
  feature_id: string;
  limit_value: number | null;
  is_unlimited: boolean;
}

const YEARLY_DISCOUNT = 0.2;

// Feature rows shown on the pricing page, read from each plan's features data.
const FEATURES: (Feature & { read: (f: Record<string, unknown>) => number | boolean | null })[] = [
  { id: "all_tools", slug: "all_tools", name: "All 350+ browser tools", unit: "bool", read: () => true },
  { id: "ai_credits", slug: "ai_credits", name: "AI credits per month", unit: "count", read: (f) => (f.ai_credits as number) ?? null },
  { id: "team_seats", slug: "team_seats", name: "Team seats", unit: "count", read: (f) => (f.team_seats as number) ?? null },
  { id: "file_storage_gb", slug: "file_storage_gb", name: "Workspace storage", unit: "GB", read: (f) => (f.file_storage_gb as number) ?? null },
  { id: "priority_support", slug: "priority_support", name: "Priority support", unit: "bool", read: (f) => !!f.priority_support },
  { id: "api", slug: "api", name: "API access", unit: "bool", read: (f) => Array.isArray(f.tools) && (f.tools as string[]).includes("api") },
  { id: "sso", slug: "sso", name: "Single sign-on", unit: "bool", read: (f) => !!f.sso },
];

let cache: { plans: Plan[]; planFeatures: PlanFeature[] } | null = null;

export function usePlansCatalog() {
  const [data, setData] = useState(cache);
  const [loading, setLoading] = useState(!cache);

  useEffect(() => {
    if (cache) return;
    let alive = true;
    (async () => {
      const { data: rows } = await supabase
        .from("plans")
        .select("id, code, name, description, price_cents, currency, features, sort_order, is_active")
        .eq("is_active", true)
        .order("sort_order");
      const plans: Plan[] = [];
      const planFeatures: PlanFeature[] = [];
      for (const r of (rows ?? []) as any[]) {
        plans.push({
          id: r.id, slug: r.code, name: r.name, description: r.description,
          price_monthly_cents: r.price_cents,
          price_yearly_cents: Math.round(r.price_cents * 12 * (1 - YEARLY_DISCOUNT)),
          currency: r.currency, is_public: true, sort_order: r.sort_order, trial_days: 0,
        });
        const f = (r.features ?? {}) as Record<string, unknown>;
        for (const feat of FEATURES) {
          const v = feat.read(f);
          planFeatures.push({
            plan_id: r.id, feature_id: feat.id,
            limit_value: typeof v === "number" ? v : v ? 1 : 0,
            is_unlimited: false,
          });
        }
      }
      cache = { plans, planFeatures };
      if (alive) { setData(cache); setLoading(false); }
    })().catch(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, []);

  return {
    plans: data?.plans ?? [],
    features: FEATURES.map(({ read: _r, ...f }) => f) as Feature[],
    planFeatures: data?.planFeatures ?? [],
    loading,
  };
}

export function formatFeatureValue(feature: Feature, pf: PlanFeature | undefined): string | boolean {
  if (!pf) return "-";
  if (pf.is_unlimited) return "Unlimited";
  if (feature.unit === "bool") return (pf.limit_value ?? 0) > 0;
  if (pf.limit_value == null) return "-";
  return feature.unit === "GB" ? `${pf.limit_value} GB` : pf.limit_value.toLocaleString();
}
