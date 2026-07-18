// Wave F | Prompt A/B experiments.
//
// Resolves whether an active experiment exists for a (prompt_slug, tenant)
// and deterministically buckets a user into variant A or B.

export interface ExperimentAssignment {
  experimentId: string;
  name: string;
  variant: "A" | "B";
  version: number;
  splitPercent: number;
}

/**
 * FNV-1a 32-bit hash → 0..99. Deterministic per (userId, experimentId) so a
 * given user consistently sees the same variant across sessions.
 */
function bucket(userId: string, seed: string): number {
  const input = `${userId}:${seed}`;
  let h = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0) % 100;
}

/**
 * Look up the highest-priority active experiment for a prompt slug. Tenant-
 * scoped experiments beat global ones. Returns `null` when no experiment
 * applies (caller should fall back to the default `is_active` prompt).
 */
export async function resolveExperiment(
  admin: any,
  { promptSlug, tenantId, userId }: { promptSlug: string; tenantId: string | null; userId: string },
): Promise<ExperimentAssignment | null> {
  const { data, error } = await admin
    .from("ai_prompt_experiments")
    .select("id, name, tenant_id, variant_a_version, variant_b_version, split_percent")
    .eq("prompt_slug", promptSlug)
    .eq("is_active", true);
  if (error || !data || data.length === 0) return null;

  // Prefer tenant-specific over global (tenant_id IS NULL).
  const scoped = data.find((r: any) => tenantId && r.tenant_id === tenantId);
  const globalRow = data.find((r: any) => r.tenant_id === null);
  const row = scoped ?? globalRow;
  if (!row) return null;

  const b = bucket(userId, row.id);
  const isB = b < row.split_percent;
  return {
    experimentId: row.id,
    name: row.name,
    variant: isB ? "B" : "A",
    version: isB ? row.variant_b_version : row.variant_a_version,
    splitPercent: row.split_percent,
  };
}
