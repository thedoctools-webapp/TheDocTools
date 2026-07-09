// P21 referral hooks | owns generate-if-missing + list signups + redeem.
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export interface ReferralCode {
  user_id: string;
  code: string;
  uses: number;
  credits_earned: number;
}

export interface ReferralSignup {
  id: string;
  code: string;
  referee_id: string;
  credits_granted: number;
  created_at: string;
}

function generateCode(): string {
  const alphabet = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
  let out = "";
  const arr = new Uint32Array(8);
  crypto.getRandomValues(arr);
  for (let i = 0; i < 8; i++) out += alphabet[arr[i] % alphabet.length];
  return out;
}

export function useMyReferralCode() {
  const qc = useQueryClient();
  const query = useQuery({
    queryKey: ["referral.myCode"],
    queryFn: async (): Promise<ReferralCode | null> => {
      const { data: userRes } = await supabase.auth.getUser();
      if (!userRes.user) return null;
      const { data, error } = await supabase
        .from("referral_codes")
        .select("user_id, code, uses, credits_earned")
        .eq("user_id", userRes.user.id)
        .maybeSingle();
      if (error) throw error;
      return data as ReferralCode | null;
    },
  });

  const create = useMutation({
    mutationFn: async () => {
      const { data: userRes } = await supabase.auth.getUser();
      if (!userRes.user) throw new Error("Sign in required");
      // Retry a few times in case of collision.
      for (let attempt = 0; attempt < 5; attempt++) {
        const code = generateCode();
        const { data, error } = await supabase
          .from("referral_codes")
          .insert({ user_id: userRes.user.id, code })
          .select("user_id, code, uses, credits_earned")
          .maybeSingle();
        if (!error && data) return data as ReferralCode;
        if (error && !String(error.message).toLowerCase().includes("duplicate")) throw error;
      }
      throw new Error("Could not allocate a unique code, try again");
    },
    onSuccess: (row) => qc.setQueryData(["referral.myCode"], row),
  });

  return { ...query, ensureCode: create };
}

export function useMyReferralSignups() {
  return useQuery({
    queryKey: ["referral.signups"],
    queryFn: async () => {
      const { data: userRes } = await supabase.auth.getUser();
      if (!userRes.user) return [] as ReferralSignup[];
      const { data, error } = await supabase
        .from("referral_signups")
        .select("id, code, referee_id, credits_granted, created_at")
        .eq("referrer_id", userRes.user.id)
        .order("created_at", { ascending: false })
        .limit(50);
      if (error) throw error;
      return (data ?? []) as ReferralSignup[];
    },
  });
}

export function useRedeemReferral() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (code: string) => {
      const { data, error } = await supabase.rpc("redeem_referral", { _code: code });
      if (error) throw error;
      return data as { ok: boolean; error?: string; credits?: number };
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["ai.credits"] });
    },
  });
}
