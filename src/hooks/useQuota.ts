// Wave 3: useQuota(toolSlug)
// Reads the user's monthly quota usage for a tool from execution_quota_usage.
// Returns { used, limit, remaining, exhausted, loading }.
//
// The per-tool monthly limit currently lives in the server-side registry, so
// we duplicate the well-known limits here. When the client renders a chip
// with no limit info it falls back to "unlimited".
import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";

// Mirror of the monthlyLimit set in _shared/execution/registry.ts (kept lax on purpose;
// server enforces the real number, this is only for UI hinting).
const CLIENT_LIMITS: Record<string, number | null> = {
  "pdf-merge": 500,
  "pdf-split": 500,
  "ai-summarize": 100,
};

export interface QuotaState {
  used: number;
  limit: number | null;
  remaining: number | null;
  exhausted: boolean;
  loading: boolean;
  error?: string;
}

export function useQuota(toolSlug: string): QuotaState {
  const { user } = useAuth();
  const [state, setState] = useState<QuotaState>({
    used: 0, limit: null, remaining: null, exhausted: false, loading: true,
  });
  const limit = useMemo(() => CLIENT_LIMITS[toolSlug] ?? null, [toolSlug]);

  useEffect(() => {
    let cancelled = false;
    if (!user?.id) {
      setState({ used: 0, limit, remaining: null, exhausted: false, loading: false });
      return;
    }
    (async () => {
      const monthStart = new Date();
      monthStart.setUTCDate(1);
      monthStart.setUTCHours(0, 0, 0, 0);
      const { data, error } = await supabase
        .from("execution_quota_usage")
        .select("executions_count")
        .eq("user_id", user.id)
        .eq("tool_slug", toolSlug)
        .gte("period_month", monthStart.toISOString().slice(0, 10));
      if (cancelled) return;
      if (error) {
        setState({ used: 0, limit, remaining: limit, exhausted: false, loading: false, error: error.message });
        return;
      }
      const used = (data ?? []).reduce((s, r: any) => s + (r.executions_count ?? 0), 0);
      const remaining = limit != null ? Math.max(0, limit - used) : null;
      const exhausted = remaining != null && remaining <= 0;
      setState({ used, limit, remaining, exhausted, loading: false });
    })();
    return () => { cancelled = true; };
  }, [user?.id, toolSlug, limit]);

  return state;
}
