// Wave 3: Monetization hooks | Subscription, invoices, coupon validation.
import { useMutation, useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export interface PlanRow {
  id: string;
  code: string;
  name: string;
  description: string | null;
  price_cents: number;
  currency: string;
  interval: string;
  features: Record<string, unknown>;
  credits_included: number;
  sort_order: number;
}

export interface SubscriptionRow {
  id: string;
  plan_id: string;
  provider: string;
  status: string;
  current_period_end: string | null;
  cancel_at: string | null;
  trial_end: string | null;
}

export interface InvoiceRow {
  id: string;
  number: string | null;
  amount_cents: number;
  currency: string;
  status: string;
  hosted_url: string | null;
  pdf_url: string | null;
  issued_at: string | null;
  paid_at: string | null;
}

export function useActivePlans() {
  return useQuery({
    queryKey: ["plans", "active"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("plans")
        .select("*")
        .eq("is_active", true)
        .order("sort_order", { ascending: true });
      if (error) throw error;
      return (data ?? []) as unknown as PlanRow[];
    },
  });
}

export function useMySubscription() {
  return useQuery({
    queryKey: ["subscription", "mine"],
    queryFn: async () => {
      const { data: sess } = await supabase.auth.getSession();
      const uid = sess.session?.user.id;
      if (!uid) return null;
      const { data, error } = await supabase
        .from("subscriptions")
        .select("*")
        .or(`user_id.eq.${uid}`)
        .in("status", ["trialing", "active", "past_due"])
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (error) throw error;
      return (data ?? null) as unknown as SubscriptionRow | null;
    },
  });
}

export function useMyInvoices(limit = 20) {
  return useQuery({
    queryKey: ["invoices", "mine", limit],
    queryFn: async () => {
      const { data: sess } = await supabase.auth.getSession();
      const uid = sess.session?.user.id;
      if (!uid) return [];
      const { data, error } = await supabase
        .from("invoices")
        .select("*")
        .eq("user_id", uid)
        .order("issued_at", { ascending: false, nullsFirst: false })
        .limit(limit);
      if (error) throw error;
      return (data ?? []) as unknown as InvoiceRow[];
    },
  });
}

export function useValidateCoupon() {
  return useMutation({
    mutationFn: async (code: string) => {
      const trimmed = code.trim().toUpperCase();
      if (!trimmed) throw new Error("Enter a coupon code");
      const { data, error } = await supabase
        .from("coupons")
        .select("code, name, percent_off, amount_off_cents, currency, duration, expires_at, active, max_redemptions, redemptions")
        .eq("code", trimmed)
        .eq("active", true)
        .maybeSingle();
      if (error) throw error;
      if (!data) throw new Error("Invalid coupon");
      if (data.expires_at && new Date(data.expires_at) < new Date()) {
        throw new Error("Coupon expired");
      }
      if (data.max_redemptions && data.redemptions >= data.max_redemptions) {
        throw new Error("Coupon exhausted");
      }
      return data;
    },
  });
}

export function formatMoney(cents: number, currency = "USD") {
  return new Intl.NumberFormat("en-US", { style: "currency", currency }).format(cents / 100);
}
