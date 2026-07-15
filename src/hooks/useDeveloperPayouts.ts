import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export interface PayoutRun {
  id: string;
  period_start: string;
  period_end: string;
  status: string;
  currency: string;
  totals_cents: number;
  notes: string | null;
  created_at: string;
}

export interface Payout {
  id: string;
  run_id: string;
  developer_id: string;
  listing_id: string | null;
  amount_cents: number;
  currency: string;
  status: string;
  external_ref: string | null;
  paid_at: string | null;
  notes: string | null;
  created_at: string;
}

export function usePayoutRuns() {
  return useQuery({
    queryKey: ["payout-runs"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("developer_payout_runs")
        .select("*")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return (data ?? []) as PayoutRun[];
    },
  });
}

export function usePayoutsForRun(runId: string | null) {
  return useQuery({
    queryKey: ["payouts", runId],
    enabled: !!runId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("developer_payouts")
        .select("*")
        .eq("run_id", runId!)
        .order("amount_cents", { ascending: false });
      if (error) throw error;
      return (data ?? []) as Payout[];
    },
  });
}

export function useComputePayoutRun() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ start, end }: { start: string; end: string }) => {
      const { data, error } = await supabase.rpc("compute_developer_payouts", {
        p_period_start: start,
        p_period_end: end,
      });
      if (error) throw error;
      return data as string;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["payout-runs"] }),
  });
}

export function useUpdatePayoutRun() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, patch }: { id: string; patch: Partial<PayoutRun> }) => {
      const { error } = await supabase.from("developer_payout_runs").update(patch).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["payout-runs"] }),
  });
}

export function useUpdatePayout() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, patch }: { id: string; patch: Partial<Payout> }) => {
      const { error } = await supabase.from("developer_payouts").update(patch).eq("id", id);
      if (error) throw error;
    },
    onSuccess: (_d, v) => qc.invalidateQueries({ queryKey: ["payouts"] }),
  });
}

export function useMarkPayoutPaid() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, externalRef }: { id: string; externalRef?: string }) => {
      const { error } = await supabase
        .from("developer_payouts")
        .update({ status: "paid", paid_at: new Date().toISOString(), external_ref: externalRef ?? null })
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["payouts"] }),
  });
}
