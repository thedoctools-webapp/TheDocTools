// Ordered validate() gate for the Execution Engine.
// auth -> tenant -> subscription -> tool enabled -> input schema (Zod)
// -> file constraints -> quota (with admin override) -> rate limit -> AI credits
// -> cache lookup (Wave 6)
//
// Each stage returns a ValidationError or null. First failure short-circuits.
import { z } from "npm:zod@3.23.8";
import { createClient, SupabaseClient } from "npm:@supabase/supabase-js@2";
import { buildCacheKey } from "./registry.ts";

export interface ToolSchemaSpec {
  slug: string;
  version: string;
  input: z.ZodTypeAny;
  files?: { maxBytes?: number; maxCount?: number; mimeAllowlist?: string[] };
  quota?: { key: string; costPerRun?: number; monthlyLimit?: number };
  rateLimit?: { bucket: string; perMinute: number; perHour?: number };
  aiCredits?: { cost: number };
  serverOnly?: boolean;
}

export interface ValidationContext {
  supabase: SupabaseClient;
  serviceClient: SupabaseClient;
  userId: string;
  tenantId?: string | null;
  toolSlug: string;
  params: Record<string, unknown>;
  correlationId: string;
}

export interface ValidationError {
  code:
    | "unauthorized" | "forbidden" | "not_found" | "unprocessable"
    | "rate_limited" | "conflict" | "bad_request" | "quota_exceeded";
  title: string;
  detail?: string;
  extensions?: Record<string, unknown>;
}

export interface CacheHit {
  cacheKey: string;
  result: unknown;
  resultRef: string | null;
  expiresAt: string | null;
}

export interface DuplicateHit {
  executionId: string;
  status: string;
}

export interface ValidationOk {
  tool: ToolSchemaSpec;
  parsedInput: unknown;
  tenantId: string | null;
  priority: "realtime" | "high" | "normal" | "low" | "batch";
  cacheKey?: string;
  paramsHash?: string;
  cacheHit?: CacheHit;
  duplicate?: DuplicateHit;
}

export type ValidationResult =
  | { ok: true; value: ValidationOk }
  | { ok: false; error: ValidationError };

export interface ValidateOptions {
  ctx: ValidationContext;
  getToolSchema: (slug: string) => (ToolSchemaSpec & { cache?: { enabled: boolean; ttlSeconds: number; scope: "tenant" | "global" } }) | undefined;
}

export async function validate(opts: ValidateOptions): Promise<ValidationResult> {
  const { ctx, getToolSchema } = opts;

  if (!ctx.userId) return err("unauthorized", "Authentication required");

  let tenantId = ctx.tenantId ?? null;
  if (tenantId) {
    const { data: member } = await ctx.serviceClient
      .from("workspace_members").select("workspace_id")
      .eq("workspace_id", tenantId).eq("user_id", ctx.userId).maybeSingle();
    if (!member) return err("forbidden", "User not a member of tenant");
  }

  const { data: sub } = await ctx.serviceClient
    .from("subscriptions").select("status").eq("user_id", ctx.userId).maybeSingle();
  if (sub && !["active", "trialing", "past_due"].includes(sub.status)) {
    return err("forbidden", "Subscription inactive", { status: sub.status });
  }

  const tool = getToolSchema(ctx.toolSlug);
  if (!tool) return err("not_found", `Tool not registered: ${ctx.toolSlug}`);

  // Wave 8: feature-flag gate (master + per-tool). Admins bypass.
  const { data: isAdmin } = await ctx.serviceClient.rpc("has_role", { _user_id: ctx.userId, _role: "admin" });
  if (!isAdmin) {
    const { data: flags } = await ctx.serviceClient
      .from("feature_flags")
      .select("slug, is_enabled, rollout_percentage")
      .in("slug", ["execution_engine.enabled", `execution_engine.tool.${tool.slug}`])
      .is("deleted_at", null);
    const master = (flags ?? []).find((f: any) => f.slug === "execution_engine.enabled");
    const perTool = (flags ?? []).find((f: any) => f.slug === `execution_engine.tool.${tool.slug}`);
    const allow = (f: any) => f?.is_enabled && (Number(f.rollout_percentage ?? 0) >= rolloutBucket(ctx.userId));
    if (!allow(master) || !allow(perTool)) {
      return err("forbidden", "Execution engine not enabled for this tool", { tool: tool.slug });
    }
  }

  const { data: toolRow } = await ctx.serviceClient
    .from("tools").select("id, is_active, status").eq("slug", ctx.toolSlug).maybeSingle();
  if (toolRow && (toolRow.is_active === false || toolRow.status === "archived")) {
    return err("forbidden", "Tool disabled");
  }

  // Wave 2: per-tool feature-flag gate (tool_feature_flags) + maintenance lifecycle gate
  if (toolRow?.id && !isAdmin) {
    const { data: tfs } = await ctx.serviceClient
      .from("tool_feature_flags")
      .select("is_enabled, rollout_percentage, scope, scope_ref")
      .eq("tool_id", toolRow.id);
    if (tfs && tfs.length > 0) {
      const bucket = rolloutBucket(ctx.userId);
      const applicable = tfs.filter((f: any) =>
        f.scope === "global" ||
        (f.scope === "tenant" && f.scope_ref === tenantId) ||
        (f.scope === "user" && f.scope_ref === ctx.userId));
      const blocked = applicable.find((f: any) =>
        !f.is_enabled || Number(f.rollout_percentage ?? 0) < bucket);
      if (blocked) return err("forbidden", "Tool disabled by feature flag", { tool: tool.slug });
    }
    const { data: lc } = await ctx.serviceClient
      .from("tool_lifecycle_events")
      .select("to_state, metadata")
      .eq("tool_id", toolRow.id)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (lc) {
      const state = String(lc.to_state ?? "").toLowerCase();
      if (["archived", "deprecated", "retired", "maintenance"].includes(state)) {
        return err("forbidden", `Tool ${state}`, { tool: tool.slug, state });
      }
      if ((lc.metadata as any)?.maintenance === true) {
        return err("forbidden", "Tool in maintenance", { tool: tool.slug });
      }
    }
  }

  const parsed = tool.input.safeParse(ctx.params);
  if (!parsed.success) {
    return err("unprocessable", "Invalid input", { issues: parsed.error.flatten() });
  }
  const parsedInput = parsed.data as Record<string, unknown>;

  if (tool.files) {
    const fileIds = collectFileIds(parsedInput);
    if (tool.files.maxCount && fileIds.length > tool.files.maxCount) {
      return err("unprocessable", `Too many files (max ${tool.files.maxCount})`);
    }
    if (fileIds.length && (tool.files.maxBytes || tool.files.mimeAllowlist)) {
      const { data: assets } = await ctx.serviceClient
        .from("media_assets").select("id, bytes, mime, metadata").in("id", fileIds);
      if (!assets || assets.length !== fileIds.length) {
        return err("unprocessable", "One or more files missing or inaccessible");
      }
      const totalBytes = assets.reduce((s: number, a: any) => s + (a.bytes ?? 0), 0);
      if (tool.files.maxBytes && totalBytes > tool.files.maxBytes) {
        return err("unprocessable", "File size exceeds limit", { total_bytes: totalBytes, limit: tool.files.maxBytes });
      }
      // Wave 2: strict MIME + magic-byte verification
      for (const a of assets as any[]) {
        if (!a.mime) {
          return err("unprocessable", "File missing MIME type", { file_id: a.id });
        }
        if (tool.files.mimeAllowlist && !tool.files.mimeAllowlist.includes(a.mime)) {
          return err("unprocessable", `Disallowed mime: ${a.mime}`, { file_id: a.id });
        }
        const meta = (a.metadata ?? {}) as Record<string, unknown>;
        const detected = typeof meta.detected_mime === "string" ? meta.detected_mime : null;
        if (detected && detected !== a.mime) {
          return err("unprocessable", "MIME mismatch (magic-byte check failed)", {
            file_id: a.id, declared: a.mime, detected,
          });
        }
      }
    }
  }

  // Wave 2: duplicate detection short-circuit.
  // If the same user submitted the same params to the same tool within the last 60s
  // and that execution is still active or just completed, reuse it.
  let paramsHash: string | undefined;
  try {
    const built = await buildCacheKey(tool.slug, tool.version, parsedInput, tenantId, "tenant");
    paramsHash = built.paramsHash;
    const sixtySecAgo = new Date(Date.now() - 60_000).toISOString();
    const { data: dup } = await ctx.serviceClient
      .from("tool_executions")
      .select("id, status")
      .eq("user_id", ctx.userId)
      .eq("tool_slug", tool.slug)
      .gte("created_at", sixtySecAgo)
      .contains("metadata", { params_hash: paramsHash })
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (dup) {
      await ctx.serviceClient.from("execution_events").insert({
        execution_id: dup.id,
        event_type: "execution.duplicate_detected",
        payload: { user_id: ctx.userId, params_hash: paramsHash },
      });
      return { ok: true, value: { tool, parsedInput, tenantId, priority: "realtime", paramsHash, duplicate: { executionId: dup.id, status: dup.status } } };
    }
  } catch { /* non-fatal */ }

  // Cache lookup BEFORE quota/rate consumption to avoid double-charging on hit.
  let cacheKey: string | undefined;
  let cacheHit: CacheHit | undefined;
  if (tool.cache?.enabled) {
    const built = await buildCacheKey(tool.slug, tool.version, parsedInput, tenantId, tool.cache.scope);
    cacheKey = built.cacheKey;
    const { data: rows } = await ctx.serviceClient.rpc("execution_cache_get", { _cache_key: cacheKey });
    const hit = Array.isArray(rows) ? rows[0] : rows;
    if (hit) {
      cacheHit = {
        cacheKey,
        result: (hit as any).result,
        resultRef: (hit as any).result_ref ?? null,
        expiresAt: (hit as any).expires_at ?? null,
      };
      return { ok: true, value: { tool, parsedInput, tenantId, priority: "realtime", cacheKey, paramsHash, cacheHit } };
    }
  }

  // Quota enforcement (Wave 6) with admin override support in RPC
  if (tool.quota) {
    const cost = tool.quota.costPerRun ?? 1;
    const limit = (tool as any).quota?.monthlyLimit ?? null;
    const { data: quotaResult, error: quotaErr } = await ctx.serviceClient.rpc(
      "check_and_consume_execution_quota",
      { _user_id: ctx.userId, _tenant_id: tenantId, _tool_slug: tool.slug, _cost: cost, _monthly_limit: limit },
    );
    if (quotaErr) return err("unprocessable", "Quota check failed", { detail: quotaErr.message });
    if (quotaResult && (quotaResult as any).allowed === false) {
      return err("quota_exceeded", "Monthly quota exceeded", {
        used: (quotaResult as any).used, limit: (quotaResult as any).limit, tool: tool.slug,
      });
    }
  }

  // Rate limit token bucket with admin bypass
  if (tool.rateLimit) {
    const { data: bypass } = await ctx.serviceClient
      .from("execution_admin_overrides")
      .select("id")
      .eq("override_type", "rate_limit_bypass")
      .or(`scope_id.eq.${ctx.userId},scope_id.eq.${tool.slug}`)
      .limit(1)
      .maybeSingle();

    if (!bypass) {
      const bucketKey = `${tool.rateLimit.bucket}:${ctx.userId}`;
      const now = new Date();
      const capacity = tool.rateLimit.perMinute;
      const refillPerSec = capacity / 60;
      const { data: bucket } = await ctx.serviceClient
        .from("execution_rate_limits")
        .select("tokens, last_refill_at, capacity, refill_per_sec")
        .eq("bucket_key", bucketKey).maybeSingle();
      let tokens = bucket?.tokens ?? capacity;
      const lastRefill = bucket?.last_refill_at ? new Date(bucket.last_refill_at) : now;
      const elapsedSec = Math.max(0, (now.getTime() - lastRefill.getTime()) / 1000);
      tokens = Math.min(capacity, Number(tokens) + elapsedSec * (bucket?.refill_per_sec ?? refillPerSec));
      if (tokens < 1) return err("rate_limited", "Rate limit exceeded", { retry_after_seconds: 60 });
      await ctx.serviceClient.from("execution_rate_limits").upsert({
        bucket_key: bucketKey, tokens: tokens - 1, capacity, refill_per_sec: refillPerSec,
        last_refill_at: now.toISOString(), updated_at: now.toISOString(),
      });
    }
  }

  if (tool.aiCredits) {
    const { data: credits } = await ctx.serviceClient
      .from("ai_credits").select("balance").eq("user_id", ctx.userId).maybeSingle();
    if (!credits || credits.balance < tool.aiCredits.cost) {
      return err("forbidden", "Insufficient AI credits", {
        required: tool.aiCredits.cost, balance: credits?.balance ?? 0,
      });
    }
  }

  return { ok: true, value: { tool, parsedInput, tenantId, priority: "normal", cacheKey, paramsHash } };
}

function collectFileIds(input: Record<string, unknown>): string[] {
  const out: string[] = [];
  const walk = (v: unknown) => {
    if (typeof v === "string" && /^[0-9a-f-]{36}$/i.test(v)) out.push(v);
    else if (Array.isArray(v)) v.forEach(walk);
    else if (v && typeof v === "object") Object.values(v as object).forEach(walk);
  };
  walk(input);
  return out;
}

function err(code: ValidationError["code"], title: string, extensions?: Record<string, unknown>): ValidationResult {
  return { ok: false, error: { code, title, extensions } };
}

export function makeClients(req: Request) {
  const url = Deno.env.get("SUPABASE_URL")!;
  const anon = Deno.env.get("SUPABASE_ANON_KEY")!;
  const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const authHeader = req.headers.get("Authorization") ?? "";
  const supabase = createClient(url, anon, { global: { headers: { Authorization: authHeader } } });
  const serviceClient = createClient(url, service);
  return { supabase, serviceClient };
}

// Stable per-user bucket 0..99 for percentage rollout.
export function rolloutBucket(userId: string): number {
  let h = 2166136261;
  for (let i = 0; i < userId.length; i++) {
    h ^= userId.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h) % 100;
}

