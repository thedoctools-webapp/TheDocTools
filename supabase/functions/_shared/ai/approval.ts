// Wave L | Human-in-the-loop tool approvals.
//
// Wraps an AI SDK tool so its `execute` function first checks the
// `ai_agent_approvals` table for a matching, approved row. If none exists,
// a pending row is inserted and the agent run is halted by throwing a
// well-known sentinel error that the caller converts into an
// `awaiting_approval` status.

// deno-lint-ignore-file no-explicit-any
import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2";

export const APPROVAL_PENDING_SENTINEL = "AGENT_APPROVAL_PENDING";

export interface ApprovalGateContext {
  admin: SupabaseClient;
  runId: string;
  agentId: string;
  userId: string;
  tenantId: string | null;
}

/**
 * Returns a new tool whose execute function enforces human approval.
 * Approval rows are matched by (run_id, tool_name) — the first pending
 * decision for that pair blocks further tool runs of that name.
 */
export function wrapToolWithApproval(
  toolName: string,
  originalTool: any,
  ctx: ApprovalGateContext,
): any {
  const originalExecute = originalTool?.execute;
  if (typeof originalExecute !== "function") return originalTool;

  return {
    ...originalTool,
    async execute(input: unknown, options: unknown) {
      // Look for an existing approval decision for this run + tool.
      const { data: existing } = await ctx.admin
        .from("ai_agent_approvals")
        .select("id, status")
        .eq("run_id", ctx.runId)
        .eq("tool_name", toolName)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();

      if (existing?.status === "approved") {
        return await originalExecute(input, options);
      }
      if (existing?.status === "rejected") {
        throw new Error(`tool_rejected:${toolName}`);
      }

      // No decision yet | insert pending row and halt.
      await ctx.admin.from("ai_agent_approvals").insert({
        run_id: ctx.runId,
        agent_id: ctx.agentId,
        tool_name: toolName,
        tool_input: (input ?? {}) as Record<string, unknown>,
        status: "pending",
        requested_by: ctx.userId,
        tenant_id: ctx.tenantId,
      });

      const err = new Error(APPROVAL_PENDING_SENTINEL);
      (err as any).__toolName = toolName;
      throw err;
    },
  };
}

export function isApprovalPending(err: unknown): boolean {
  return err instanceof Error && err.message === APPROVAL_PENDING_SENTINEL;
}
