// Wave D | Per-tenant AI model routing + fallback chains.
//
// Resolves an ordered list of model ids to try for a given
// (tenant, tool_slug) pair, based on `ai_routing_policies`.
// The most specific active row wins (tenant+tool > tenant > tool > global),
// with `priority` (ASC) breaking ties.
//
// The gateway attempts each model in order and falls back on
// transient errors (429, 5xx, network). Terminal errors (4xx other
// than 429) abort the chain immediately.

export interface RoutingResolveInput {
  tenantId?: string | null;
  toolSlug?: string | null;
  requestedModel?: string | null;
  fallbackDefault?: string;
}

export interface RoutingChain {
  chain: string[];
  policyId: string | null;
  source: "requested" | "policy" | "default";
}

interface PolicyRow {
  id: string;
  tenant_id: string | null;
  tool_slug: string | null;
  primary_model: string;
  fallback_models: string[] | null;
  priority: number;
}

// deno-lint-ignore no-explicit-any
export async function resolveModelChain(admin: any, input: RoutingResolveInput): Promise<RoutingChain> {
  const { tenantId = null, toolSlug = null, requestedModel = null } = input;
  const fallbackDefault = input.fallbackDefault ?? "google/gemini-2.5-flash";

  // Fetch candidate active policies matching this scope. We over-fetch and
  // rank in memory to keep the query simple and avoid coupling to a specific
  // SQL dialect. The lookup index covers the WHERE clause.
  const { data, error } = await admin
    .from("ai_routing_policies")
    .select("id, tenant_id, tool_slug, primary_model, fallback_models, priority")
    .eq("is_active", true)
    .or(
      [
        tenantId ? `tenant_id.eq.${tenantId}` : "tenant_id.is.null",
        "tenant_id.is.null",
      ].join(","),
    );

  if (error || !Array.isArray(data) || data.length === 0) {
    return {
      chain: dedupe([requestedModel, fallbackDefault].filter(Boolean) as string[]),
      policyId: null,
      source: requestedModel ? "requested" : "default",
    };
  }

  const rows = (data as PolicyRow[]).filter((r) =>
    (r.tenant_id === null || r.tenant_id === tenantId) &&
    (r.tool_slug === null || r.tool_slug === toolSlug)
  );

  if (rows.length === 0) {
    return {
      chain: dedupe([requestedModel, fallbackDefault].filter(Boolean) as string[]),
      policyId: null,
      source: requestedModel ? "requested" : "default",
    };
  }

  // Specificity score: tenant+tool = 3, tenant = 2, tool = 1, global = 0.
  const score = (r: PolicyRow) =>
    (r.tenant_id ? 2 : 0) + (r.tool_slug ? 1 : 0);

  rows.sort((a, b) => {
    const s = score(b) - score(a);
    return s !== 0 ? s : a.priority - b.priority;
  });

  const winner = rows[0];
  const chain = dedupe([
    ...(requestedModel ? [requestedModel] : []),
    winner.primary_model,
    ...((winner.fallback_models ?? []) as string[]),
    fallbackDefault,
  ]);

  return { chain, policyId: winner.id, source: "policy" };
}

/** Classify a provider error to decide whether to fall back to the next model. */
export function isRetryableAiError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err ?? "");
  const status = (err as { statusCode?: number; status?: number })?.statusCode
    ?? (err as { statusCode?: number; status?: number })?.status;
  if (typeof status === "number") {
    if (status === 429) return true;
    if (status >= 500 && status < 600) return true;
    if (status >= 400 && status < 500) return false;
  }
  // Network / timeout patterns
  return /ECONNRESET|ETIMEDOUT|fetch failed|network|timeout|socket hang up|502|503|504|rate.?limit/i.test(msg);
}

function dedupe(arr: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const v of arr) {
    if (!v || seen.has(v)) continue;
    seen.add(v);
    out.push(v);
  }
  return out;
}
