// Legacy billing hook. Backing tables were removed; returns empty state until
// the new enterprise billing platform is built.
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
  return {
    plans: [] as Plan[],
    features: [] as Feature[],
    planFeatures: [] as PlanFeature[],
    loading: false,
  };
}

export function formatFeatureValue(_feature: Feature, _pf: PlanFeature | undefined): string | boolean {
  return "-";
}
