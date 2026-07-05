// Feature flag hook backed by `feature_flags` + `feature_flag_overrides`.
// Cached in TanStack Query with 60s staleTime — safe for hot paths.
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";

interface FlagRow {
  key: string;
  enabled: boolean;
  rollout_percentage: number | null;
}

interface OverrideRow {
  flag_key: string;
  enabled: boolean;
}

function hashUser(userId: string): number {
  let h = 0;
  for (let i = 0; i < userId.length; i++) h = (h * 31 + userId.charCodeAt(i)) | 0;
  return Math.abs(h) % 100;
}

export function useFeatureFlags() {
  const { user } = useAuth();

  const { data, isLoading } = useQuery({
    queryKey: ["feature-flags", user?.id ?? "anon"],
    queryFn: async () => {
      const [flagsRes, overridesRes] = await Promise.all([
        supabase.from("feature_flags").select("key, enabled, rollout_percentage"),
        user
          ? supabase
              .from("feature_flag_overrides")
              .select("flag_key, enabled")
              .eq("user_id", user.id)
          : Promise.resolve({ data: [] as OverrideRow[] }),
      ]);

      const flags = (flagsRes.data ?? []) as FlagRow[];
      const overrides = new Map<string, boolean>();
      ((overridesRes as any).data ?? []).forEach((o: OverrideRow) =>
        overrides.set(o.flag_key, o.enabled),
      );

      const bucket = user ? hashUser(user.id) : 0;
      const map = new Map<string, boolean>();
      for (const f of flags) {
        if (overrides.has(f.key)) {
          map.set(f.key, overrides.get(f.key)!);
          continue;
        }
        if (!f.enabled) {
          map.set(f.key, false);
          continue;
        }
        const rollout = f.rollout_percentage ?? 100;
        map.set(f.key, bucket < rollout);
      }
      return map;
    },
    staleTime: 60_000,
  });

  const isEnabled = (key: string) => data?.get(key) ?? false;
  return { isEnabled, isLoading };
}
