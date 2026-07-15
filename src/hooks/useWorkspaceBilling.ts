import { useEffect, useState, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";

export interface WorkspaceBilling {
  seats: number;
  seatsUsed: number;
  planName: string | null;
  planCode: string | null;
  status: string | null;
  currentPeriodEnd: string | null;
  subscriptionId: string | null;
}

export const useWorkspaceBilling = (workspaceId: string | null | undefined) => {
  const [data, setData] = useState<WorkspaceBilling | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    if (!workspaceId) {
      setData(null);
      setLoading(false);
      return;
    }
    setLoading(true);

    const [subRes, usageRes, limitRes] = await Promise.all([
      supabase
        .from("subscriptions")
        .select("id, seats, status, current_period_end, plans(name, code)")
        .eq("workspace_id", workspaceId)
        .in("status", ["active", "trialing", "past_due"])
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle(),
      supabase.rpc("workspace_seat_usage", { _workspace_id: workspaceId }),
      supabase.rpc("workspace_seat_limit", { _workspace_id: workspaceId }),
    ]);

    const sub: any = subRes.data;
    setData({
      subscriptionId: sub?.id ?? null,
      seats: (limitRes.data as number | null) ?? sub?.seats ?? 5,
      seatsUsed: (usageRes.data as number | null) ?? 0,
      planName: sub?.plans?.name ?? "Free",
      planCode: sub?.plans?.code ?? "free",
      status: sub?.status ?? "active",
      currentPeriodEnd: sub?.current_period_end ?? null,
    });
    setLoading(false);
  }, [workspaceId]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const updateSeats = async (subscriptionId: string, seats: number) => {
    const { error } = await supabase
      .from("subscriptions")
      .update({ seats })
      .eq("id", subscriptionId);
    if (error) throw error;
    await refresh();
  };

  return { data, loading, refresh, updateSeats };
};
