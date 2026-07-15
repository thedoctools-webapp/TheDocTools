// Client-side parity of rolloutBucket() in
// supabase/functions/_shared/execution/validate.ts.
// FNV-1a 32-bit, mod 100. Must match the server exactly.
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useUserRole } from "@/hooks/useUserRole";

export function rolloutBucket(userId: string): number {
  let h = 2166136261;
  for (let i = 0; i < userId.length; i++) {
    h ^= userId.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h) % 100;
}

type EngineFlag = {
  slug: string;
  is_enabled: boolean;
  rollout_percentage: number | null;
};

/**
 * Returns true when the current user is eligible to run `toolSlug` through
 * the Execution Engine. Admins always eligible. Mirrors server gate in
 * validate.ts so client and server agree on which path a request will take.
 */
export function useEngineToolEligibility(toolSlug: string) {
  const { user } = useAuth();
  const { isAdminRole } = useUserRole();

  const query = useQuery({
    queryKey: ["execution-engine-flags", toolSlug],
    enabled: !!user?.id,
    staleTime: 60_000,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("feature_flags")
        .select("slug, is_enabled, rollout_percentage")
        .in("slug", ["execution_engine.enabled", `execution_engine.tool.${toolSlug}`])
        .is("deleted_at", null);
      if (error) throw error;
      return (data ?? []) as EngineFlag[];
    },
  });

  const flags = query.data ?? [];
  const master = flags.find((f) => f.slug === "execution_engine.enabled");
  const perTool = flags.find((f) => f.slug === `execution_engine.tool.${toolSlug}`);

  const bucket = user?.id ? rolloutBucket(user.id) : 100;
  const allow = (f?: EngineFlag) =>
    !!f && f.is_enabled && Number(f.rollout_percentage ?? 0) >= bucket;

  const eligible = !!user?.id && (isAdminRole || (allow(master) && allow(perTool)));

  return {
    eligible,
    loading: query.isLoading,
    isAdmin: isAdminRole,
    bucket,
    master,
    perTool,
  };
}
