// P21 newsletter hooks | subscribe + confirm double opt-in.
import { useMutation } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export function useNewsletterSubscribe() {
  return useMutation({
    mutationFn: async (input: { email: string; source?: string }) => {
      const { data, error } = await supabase.rpc("subscribe_newsletter", {
        _email: input.email,
        _source: input.source ?? null,
      });
      if (error) throw error;
      return data as { ok: boolean; status?: string; confirm_token?: string; error?: string };
    },
  });
}

export function useNewsletterConfirm() {
  return useMutation({
    mutationFn: async (token: string) => {
      const { data, error } = await supabase.rpc("confirm_newsletter", { _token: token });
      if (error) throw error;
      return data as { ok: boolean; status?: string; error?: string };
    },
  });
}

export function useNewsletterUnsubscribe() {
  return useMutation({
    mutationFn: async (token: string) => {
      const { data, error } = await supabase.rpc("unsubscribe_newsletter", { _token: token });
      if (error) throw error;
      return data as { ok: boolean; status?: string; error?: string };
    },
  });
}
