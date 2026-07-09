// User-facing AI credits: balance, ledger, top-up (P23).
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

export interface AiCreditsRow {
  user_id: string;
  balance: number;
  lifetime_granted: number;
  lifetime_used: number;
  updated_at: string;
}

export interface LedgerEntry {
  id: string;
  user_id: string;
  delta: number;
  reason: string;
  ref_id: string | null;
  created_at: string;
}

export function useMyCredits() {
  return useQuery({
    queryKey: ["ai_credits", "me"],
    queryFn: async () => {
      const { data: sess } = await supabase.auth.getSession();
      const uid = sess.session?.user.id;
      if (!uid) return null;
      const { data } = await supabase
        .from("ai_credits")
        .select("*")
        .eq("user_id", uid)
        .maybeSingle();
      return (data ?? { user_id: uid, balance: 0, lifetime_granted: 0, lifetime_used: 0, updated_at: "" }) as AiCreditsRow;
    },
  });
}

export function useMyLedger(limit = 50) {
  return useQuery({
    queryKey: ["ai_credit_ledger", "me", limit],
    queryFn: async () => {
      const { data: sess } = await supabase.auth.getSession();
      const uid = sess.session?.user.id;
      if (!uid) return [];
      const { data, error } = await supabase
        .from("ai_credit_ledger")
        .select("*")
        .eq("user_id", uid)
        .order("created_at", { ascending: false })
        .limit(limit);
      if (error) throw error;
      return (data ?? []) as LedgerEntry[];
    },
  });
}

/**
 * Requests a top-up. During beta this creates a pending ledger entry that admins fulfill;
 * once Stripe/Paddle checkout is live, this hook will kick off a checkout session instead.
 */
export function useRequestTopUp() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (amount: number) => {
      const { data: sess } = await supabase.auth.getSession();
      const uid = sess.session?.user.id;
      if (!uid) throw new Error("Sign in required");
      const { error } = await supabase.from("ai_credit_ledger").insert({
        user_id: uid,
        delta: 0,
        reason: `topup_requested:${amount}`,
        ref_id: null,
      } as never);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["ai_credit_ledger", "me"] });
      toast.success("Top-up request received. We'll email you when it's processed.");
    },
    onError: (e: Error) => toast.error(e.message),
  });
}
