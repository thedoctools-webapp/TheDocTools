// Ordered validate() gate for the Execution Engine.
// auth -> tenant -> subscription -> tool enabled -> input schema (Zod)
// -> file constraints -> quota -> rate limit -> AI credits
//
// Each stage returns a ValidationError or null. First failure short-circuits.
// Errors map 1:1 to RFC 7807 problem+json responses via problem.ts.
import { z } from "npm:zod@3.23.8";
import { createClient, SupabaseClient } from "npm:@supabase/supabase-js@2";

export interface ToolSchemaSpec {
  slug: string;
  version: string;
  input: z.ZodTypeAny;
  files?: { maxBytes?: number; maxCount?: number; mimeAllowlist?: string[] };
  quota?: { key: string; costPerRun?: number };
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
    | "unauthorized"
    | "forbidden"
    | "not_found"
    | "unprocessable"
    | "rate_limited"
    | "conflict"
    | "bad_request";
  title: string;
  detail?: string;
  extensions?: Record<string, unknown>;
}

export interface ValidationOk {
  tool: ToolSchemaSpec;
  parsedInput: unknown;
  tenantId: string | null;
  priority: "realtime" | "high" | "normal" | "low" | "batch";
}

export type ValidationResult =
  | { ok: true; value: ValidationOk }
  | { ok: false; error: ValidationError };

export interface ValidateOptions {
  ctx: ValidationContext;
  getToolSchema: (slug: string) => ToolSchemaSpec | undefined;
}

export async function validate(opts: ValidateOptions): Promise<ValidationResult> {
  const { ctx, getToolSchema } = opts;

  // 1. auth
  if (!ctx.userId) {
    return err("unauthorized", "Authentication required");
  }

  // 2. tenant
  let tenantId = ctx.tenantId ?? null;
  if (tenantId) {
    const { data: member } = await ctx.serviceClient
      .from("workspace_members")
      .select("workspace_id")
      .eq("workspace_id", tenantId)
      .eq("user_id", ctx.userId)
      .maybeSingle();
    if (!member) return err("forbidden", "User not a member of tenant");
  }

  // 3. subscription (soft-check: skip if no subscription row)
  const { data: sub } = await ctx.serviceClient
    .from("subscriptions")
    .select("status")
    .eq("user_id", ctx.userId)
    .maybeSingle();
  if (sub && !["active", "trialing", "past_due"].includes(sub.status)) {
    return err("forbidden", "Subscription inactive", { status: sub.status });
  }

  // 4. tool enabled
  const tool = getToolSchema(ctx.toolSlug);
  if (!tool) return err("not_found", `Tool not registered: ${ctx.toolSlug}`);
  const { data: toolRow } = await ctx.serviceClient
    .from("tools")
    .select("id, is_active, status")
    .eq("slug", ctx.toolSlug)
    .maybeSingle();
  if (toolRow && (toolRow.is_active === false || toolRow.status === "archived")) {
    return err("forbidden", "Tool disabled");
  }

  // 5. input schema
  const parsed = tool.input.safeParse(ctx.params);
  if (!parsed.success) {
    return err("unprocessable", "Invalid input", {
      issues: parsed.error.flatten(),
    });
  }
  const parsedInput = parsed.data as Record<string, unknown>;

  // 6. file constraints
  if (tool.files) {
    const fileIds = collectFileIds(parsedInput);
    if (tool.files.maxCount && fileIds.length > tool.files.maxCount) {
      return err("unprocessable", `Too many files (max ${tool.files.maxCount})`);
    }
    if (fileIds.length && (tool.files.maxBytes || tool.files.mimeAllowlist)) {
      const { data: assets } = await ctx.serviceClient
        .from("media_assets")
        .select("id, bytes, mime_type")
        .in("id", fileIds);
      const totalBytes = (assets ?? []).reduce((s, a) => s + (a.bytes ?? 0), 0);
      if (tool.files.maxBytes && totalBytes > tool.files.maxBytes) {
        return err("unprocessable", "File size exceeds limit", {
          total_bytes: totalBytes,
          limit: tool.files.maxBytes,
        });
      }
      if (tool.files.mimeAllowlist) {
        const bad = (assets ?? []).find(
          (a) => a.mime_type && !tool.files!.mimeAllowlist!.includes(a.mime_type),
        );
        if (bad) return err("unprocessable", `Disallowed mime: ${bad.mime_type}`);
      }
    }
  }

  // 7. quota
  if (tool.quota) {
    const cost = tool.quota.costPerRun ?? 1;
    const today = new Date().toISOString().slice(0, 10);
    const { data: quota } = await ctx.serviceClient
      .from("execution_quota_usage")
      .select("used, quota_limit")
      .eq("user_id", ctx.userId)
      .eq("quota_key", tool.quota.key)
      .eq("period_date", today)
      .maybeSingle();
    if (quota && quota.quota_limit && quota.used + cost > quota.quota_limit) {
      return err("forbidden", "Quota exceeded", {
        used: quota.used,
        limit: quota.quota_limit,
      });
    }
  }

  // 8. rate limit (token bucket)
  if (tool.rateLimit) {
    const bucketKey = `${tool.rateLimit.bucket}:${ctx.userId}`;
    const now = new Date();
    const { data: bucket } = await ctx.serviceClient
      .from("execution_rate_limits")
      .select("tokens, refilled_at, capacity")
      .eq("bucket_key", bucketKey)
      .maybeSingle();
    const capacity = tool.rateLimit.perMinute;
    let tokens = bucket?.tokens ?? capacity;
    const refilledAt = bucket?.refilled_at ? new Date(bucket.refilled_at) : now;
    const elapsedMs = Math.max(0, now.getTime() - refilledAt.getTime());
    const refill = Math.floor((elapsedMs / 60_000) * capacity);
    tokens = Math.min(capacity, tokens + refill);
    if (tokens < 1) {
      return err("rate_limited", "Rate limit exceeded", {
        retry_after_seconds: 60,
      });
    }
    await ctx.serviceClient.from("execution_rate_limits").upsert({
      bucket_key: bucketKey,
      tokens: tokens - 1,
      capacity,
      refilled_at: now.toISOString(),
    });
  }

  // 9. AI credits
  if (tool.aiCredits) {
    const { data: credits } = await ctx.serviceClient
      .from("ai_credits")
      .select("balance")
      .eq("user_id", ctx.userId)
      .maybeSingle();
    if (!credits || credits.balance < tool.aiCredits.cost) {
      return err("forbidden", "Insufficient AI credits", {
        required: tool.aiCredits.cost,
        balance: credits?.balance ?? 0,
      });
    }
  }

  return {
    ok: true,
    value: {
      tool,
      parsedInput,
      tenantId,
      priority: "normal",
    },
  };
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

function err(
  code: ValidationError["code"],
  title: string,
  extensions?: Record<string, unknown>,
): ValidationResult {
  return { ok: false, error: { code, title, extensions } };
}

export function makeClients(req: Request) {
  const url = Deno.env.get("SUPABASE_URL")!;
  const anon = Deno.env.get("SUPABASE_ANON_KEY")!;
  const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const authHeader = req.headers.get("Authorization") ?? "";
  const supabase = createClient(url, anon, {
    global: { headers: { Authorization: authHeader } },
  });
  const serviceClient = createClient(url, service);
  return { supabase, serviceClient };
}
