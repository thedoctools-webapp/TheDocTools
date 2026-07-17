// Entitlements | Derives feature access from the user's active plan.
// Payment-provider agnostic: reads from `subscriptions` + `plans` only.

export interface Entitlements {
  planCode: string;
  planName: string;
  tools: string[];
  fileStorageGb: number;
  aiCredits: number;
  teamSeats: number;
  prioritySupport: boolean;
  sso: boolean;
  apiAccess: boolean;
}

export const FREE_ENTITLEMENTS: Entitlements = {
  planCode: "free",
  planName: "Free",
  tools: ["basic"],
  fileStorageGb: 1,
  aiCredits: 50,
  teamSeats: 1,
  prioritySupport: false,
  sso: false,
  apiAccess: false,
};

export function entitlementsFromPlan(
  planCode: string | undefined,
  planName: string | undefined,
  features: Record<string, unknown> | null | undefined,
  creditsIncluded: number | undefined,
): Entitlements {
  const f = features ?? {};
  const tools = Array.isArray(f.tools) ? (f.tools as string[]) : ["basic"];
  return {
    planCode: planCode ?? "free",
    planName: planName ?? "Free",
    tools,
    fileStorageGb: Number(f.file_storage_gb ?? 1),
    aiCredits: Number(creditsIncluded ?? f.ai_credits ?? 0),
    teamSeats: Number(f.team_seats ?? 1),
    prioritySupport: Boolean(f.priority_support),
    sso: Boolean(f.sso),
    apiAccess: tools.includes("api"),
  };
}

export type FeatureKey =
  | "basic"
  | "premium"
  | "ai"
  | "api"
  | "sso"
  | "priority_support";

export function canUse(ent: Entitlements, feature: FeatureKey): boolean {
  switch (feature) {
    case "basic":
    case "premium":
    case "ai":
    case "api":
      return ent.tools.includes(feature);
    case "sso":
      return ent.sso;
    case "priority_support":
      return ent.prioritySupport;
    default:
      return false;
  }
}
