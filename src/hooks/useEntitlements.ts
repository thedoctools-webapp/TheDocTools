// Reads the user's active subscription + plan and returns Entitlements.
// Falls back to Free tier when unauthenticated or no active subscription.
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import {
  entitlementsFromPlan,
  FREE_ENTITLEMENTS,
  type Entitlements,
  canUse,
  type FeatureKey,
} from "@/lib/billing/entitlements";

export function useEntitlements() {
  const { user } = useAuth();
  const query = useQuery<Entitlements>({
    queryKey: ["entitlements", user?.id ?? "guest"],
    staleTime: 60_000,
    queryFn: async () => {
      const { data: sess } = await supabase.auth.getSession();
      const uid = sess.session?.user.id;
      if (!uid) return FREE_ENTITLEMENTS;

      const { data: sub } = await supabase
        .from("subscriptions")
        .select("plan_id, status")
        .eq("user_id", uid)
        .in("status", ["trialing", "active", "past_due"])
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();

      if (!sub?.plan_id) return FREE_ENTITLEMENTS;

      const { data: plan } = await supabase
        .from("plans")
        .select("code, name, features, credits_included")
        .eq("id", sub.plan_id)
        .maybeSingle();

      if (!plan) return FREE_ENTITLEMENTS;

      return entitlementsFromPlan(
        plan.code,
        plan.name,
        plan.features as Record<string, unknown>,
        plan.credits_included,
      );
    },
  });

  const entitlements = query.data ?? FREE_ENTITLEMENTS;
  return {
    entitlements,
    isLoading: query.isLoading,
    can: (feature: FeatureKey) => canUse(entitlements, feature),
  };
}
