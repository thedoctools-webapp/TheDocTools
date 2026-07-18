// Wave E | Tenant-scoped AI budgets + rate limits.
// Wraps `check_and_consume_ai_budget` RPC and the shared rate limiter so the
// gateway can enforce per-tenant daily credit caps and RPM/RPH ceilings.
import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2";
import { rateLimit } from "../rate-limit.ts";

export interface BudgetDecision {
  allowed: boolean;
  reason?: string;
  limit?: number;
  used?: number;
  remaining?: number;
  rpm?: number;
  rph?: number;
}

/**
 * Enforce per-tenant daily credit limit AND per-minute / per-hour request rate.
 * Returns { allowed: true } when no budget row exists for the tenant.
 * Called with the service-role client from ai-gateway.
 */
export async function enforceTenantBudget(
  admin: SupabaseClient,
  params: { tenantId: string | null; toolSlug: string; credits?: number },
): Promise<BudgetDecision> {
  if (!params.tenantId) return { allowed: true, reason: "no_tenant" };

  const { data, error } = await admin.rpc("check_and_consume_ai_budget", {
    _tenant_id: params.tenantId,
    _tool_slug: params.toolSlug,
    _credits: params.credits ?? 1,
  });
  if (error) {
    // fail-open on infra error, matching rate-limit semantics
    console.error("check_and_consume_ai_budget failed", error);
    return { allowed: true, reason: "budget_infra_error" };
  }
  const decision = (data ?? {}) as BudgetDecision;
  if (!decision.allowed) return decision;

  // Rate limits are advisory-only when no budget row exists.
  if (decision.rpm) {
    const okMinute = await rateLimit(
      `ai:tenant:${params.tenantId}:${params.toolSlug}:min`,
      decision.rpm,
      60,
    );
    if (!okMinute) return { allowed: false, reason: "rate_limit_rpm", limit: decision.rpm };
  }
  if (decision.rph) {
    const okHour = await rateLimit(
      `ai:tenant:${params.tenantId}:${params.toolSlug}:hr`,
      decision.rph,
      3600,
    );
    if (!okHour) return { allowed: false, reason: "rate_limit_rph", limit: decision.rph };
  }
  return decision;
}
