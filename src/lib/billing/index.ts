// Volume 8 | Billing service layer (thin, typed wrappers around Supabase).
// All writes flow through provider webhooks; this module is read-mostly.
import { supabase } from "@/integrations/supabase/client";

export type SubscriptionStatus =
  | "trialing"
  | "active"
  | "past_due"
  | "canceled"
  | "unpaid"
  | "incomplete";

export const plans = {
  async list() {
    const { data, error } = await supabase
      .from("plans")
      .select("*, plan_features(*)")
      .order("price_cents", { ascending: true });
    if (error) throw error;
    return data ?? [];
  },
};

export const subscriptions = {
  async forWorkspace(workspaceId: string) {
    const { data, error } = await (supabase as any)
      .from("subscriptions")
      .select("*, plan:plans(*)")
      .eq("workspace_id", workspaceId)
      .maybeSingle();
    if (error) throw error;
    return data;
  },
};

export const invoices = {
  async listForWorkspace(workspaceId: string, limit = 50) {
    const { data, error } = await (supabase as any)
      .from("invoices")
      .select("*")
      .eq("workspace_id", workspaceId)
      .order("issued_at", { ascending: false })
      .limit(limit);
    if (error) throw error;
    return data ?? [];
  },
};

export const paymentMethods = {
  async listForWorkspace(workspaceId: string) {
    const { data, error } = await (supabase as any)
      .from("payment_methods")
      .select("*")
      .eq("workspace_id", workspaceId);
    if (error) throw error;
    return data ?? [];
  },
};

export const coupons = {
  async redeem(code: string, workspaceId: string) {
    const { data, error } = await (supabase as any).rpc("redeem_coupon", {
      _code: code,
      _workspace_id: workspaceId,
    });
    if (error) throw error;
    return data;
  },
};

export const usage = {
  async recordsForSubscription(subscriptionId: string, periodStart: string) {
    const { data, error } = await (supabase as any)
      .from("usage_records")
      .select("*")
      .eq("subscription_id", subscriptionId)
      .gte("period_start", periodStart);
    if (error) throw error;
    return data ?? [];
  },
};

export const credits = {
  async balance(userId: string) {
    const { data, error } = await (supabase as any)
      .from("ai_credits")
      .select("*")
      .eq("user_id", userId)
      .maybeSingle();
    if (error) throw error;
    return data;
  },
  async ledger(userId: string, limit = 100) {
    const { data, error } = await (supabase as any)
      .from("ai_credit_ledger")
      .select("*")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(limit);
    if (error) throw error;
    return data ?? [];
  },
};
