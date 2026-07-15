// Wave 1 (post-approval) | Stage emission helper for the Execution Engine.
// Workers call `emitStage()` at each pipeline checkpoint so consumers of
// `useExecutionRealtime` can render a live stepper + ETA.
import type { SupabaseClient } from "npm:@supabase/supabase-js@2";

export type StageStatus = "running" | "succeeded" | "failed";

export interface StageInput {
  executionId: string;
  stage: string;
  pct: number;
  status?: StageStatus;
  message?: string;
  data?: Record<string, unknown>;
}

/**
 * Insert-or-close a stage row. If a row with the same (execution_id, stage)
 * already exists in `running` state we update it; otherwise we insert a new
 * row. Callers should emit terminal statuses (`succeeded` | `failed`) so the
 * `ended_at` marker is set for accurate stage-duration metrics.
 */
export async function emitStage(sb: SupabaseClient, input: StageInput): Promise<void> {
  const pct = Math.max(0, Math.min(100, Math.floor(input.pct)));
  const status: StageStatus = input.status ?? "running";
  const nowIso = new Date().toISOString();

  const { data: existing } = await sb
    .from("execution_stages")
    .select("id, status")
    .eq("execution_id", input.executionId)
    .eq("stage", input.stage)
    .order("started_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  const payload = {
    stage: input.stage,
    pct,
    status,
    message: input.message ?? null,
    data: input.data ?? {},
    ended_at: status === "running" ? null : nowIso,
  };

  if (existing?.id && existing.status === "running") {
    await sb.from("execution_stages").update(payload).eq("id", existing.id);
  } else {
    await sb.from("execution_stages").insert({
      execution_id: input.executionId,
      ...payload,
    });
  }
}

/**
 * Wraps an async unit of work with a stage lifecycle: emits `running` before,
 * `succeeded` on resolve, `failed` on throw. Rethrows the original error so
 * the caller's retry/dead-letter logic stays authoritative.
 */
export async function withStage<T>(
  sb: SupabaseClient,
  base: Omit<StageInput, "status">,
  fn: () => Promise<T>,
): Promise<T> {
  await emitStage(sb, { ...base, status: "running" });
  try {
    const out = await fn();
    await emitStage(sb, { ...base, status: "succeeded", pct: base.pct });
    return out;
  } catch (e) {
    await emitStage(sb, {
      ...base,
      status: "failed",
      message: e instanceof Error ? e.message : String(e),
    });
    throw e;
  }
}
