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

export function usePlansCatalog() {
  const [plans, setPlans] = useState<Plan[]>([]);
  const [features, setFeatures] = useState<Feature[]>([]);
  const [planFeatures, setPlanFeatures] = useState<PlanFeature[]>([]);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const [{ data: p }, { data: f }, { data: pf }] = await Promise.all([
        supabase.from("plans").select("*").eq("is_public", true).order("sort_order"),
        supabase.from("features").select("*"),
        supabase.from("plan_features").select("*"),
      ]);
      if (cancelled) return;
      setPlans((p as Plan[]) ?? []);
      setFeatures((f as Feature[]) ?? []);
      setPlanFeatures((pf as PlanFeature[]) ?? []);
      setLoading(false);
    })();
    return () => { cancelled = true; };
  }, []);
  return { plans, features, planFeatures, loading };
}

const SUPPORT_TIERS = ["Community", "Email", "Dedicated"];

export function formatFeatureValue(
  feature: Feature,
  pf: PlanFeature | undefined
): string | boolean {
  if (!pf) return false;
  if (pf.is_unlimited) return "Unlimited";
  const unit = feature.unit ?? "";
  const v = pf.limit_value;
  if (unit === "bool") return (v ?? 0) > 0;
  if (unit === "tier") return SUPPORT_TIERS[v ?? 0] ?? "-";
  if (unit === "MB") {
    if (v == null) return "-";
    return v >= 1024 ? `${(v / 1024).toFixed(0)} GB` : `${v} MB`;
  }
  if (unit === "tasks/day") return v == null ? "-" : `${v} / day`;
  if (unit === "seats") return v == null ? "-" : `${v}`;
  return v == null ? "-" : String(v);
}
