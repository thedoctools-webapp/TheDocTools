// Server-side mirror of src/lib/execution/validators/registry.ts.
// Kept in sync manually; source of truth for validate() + worker retry/cache.
import { z } from "npm:zod@3.23.8";
import type { ToolSchemaSpec } from "./validate.ts";

export interface RetryPolicy {
  maxAttempts: number;
  baseMs: number;
  factor: number;
  maxMs: number;
  retryableCodes?: string[];
}

export interface CachePolicy {
  enabled: boolean;
  ttlSeconds: number;
  scope: "tenant" | "global";
}

export interface ToolSchemaFull extends ToolSchemaSpec {
  retry?: RetryPolicy;
  cache?: CachePolicy;
}

const DEFAULT_RETRY: RetryPolicy = {
  maxAttempts: 5,
  baseMs: 1000,
  factor: 2,
  maxMs: 60_000,
  retryableCodes: ["worker_error", "timeout", "upstream_5xx", "network_error"],
};

const registry = new Map<string, ToolSchemaFull>();
const reg = (s: ToolSchemaFull) => registry.set(s.slug, { retry: DEFAULT_RETRY, ...s });

reg({
  slug: "pdf-merge",
  version: "1.0.0",
  input: z.object({
    files: z.array(z.string().uuid()).min(2).max(50),
    output_name: z.string().min(1).max(200).optional(),
  }),
  files: { maxCount: 50, maxBytes: 200 * 1024 * 1024, mimeAllowlist: ["application/pdf"] },
  quota: { key: "pdf.merge", costPerRun: 1 },
  rateLimit: { bucket: "pdf.merge", perMinute: 30, perHour: 300 },
  retry: { maxAttempts: 3, baseMs: 500, factor: 2, maxMs: 15_000 },
});

reg({
  slug: "pdf-split",
  version: "1.0.0",
  input: z.object({
    file: z.string().uuid(),
    ranges: z.array(z.object({ from: z.number().int().min(1), to: z.number().int().min(1) })).min(1),
  }),
  files: { maxCount: 1, maxBytes: 200 * 1024 * 1024, mimeAllowlist: ["application/pdf"] },
  quota: { key: "pdf.split", costPerRun: 1 },
  rateLimit: { bucket: "pdf.split", perMinute: 30 },
  retry: { maxAttempts: 3, baseMs: 500, factor: 2, maxMs: 15_000 },
});

reg({
  slug: "ai-summarize",
  version: "1.0.0",
  input: z.object({
    text: z.string().min(1).max(200_000),
    style: z.enum(["bullet", "paragraph", "tldr"]).default("bullet"),
  }),
  quota: { key: "ai.summarize", costPerRun: 1 },
  rateLimit: { bucket: "ai.summarize", perMinute: 10, perHour: 100 },
  aiCredits: { cost: 5 },
  serverOnly: true,
  retry: { maxAttempts: 4, baseMs: 2000, factor: 2, maxMs: 30_000, retryableCodes: ["upstream_5xx","rate_limited","timeout"] },
  cache: { enabled: true, ttlSeconds: 3600, scope: "tenant" },
});

export function getToolSchema(slug: string): ToolSchemaFull | undefined {
  return registry.get(slug);
}
export function listToolSchemas(): ToolSchemaFull[] {
  return Array.from(registry.values());
}

export async function sha256Hex(input: string): Promise<string> {
  const bytes = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

export async function buildCacheKey(
  toolSlug: string,
  toolVersion: string,
  params: unknown,
  tenantId: string | null,
  scope: "tenant" | "global",
): Promise<{ cacheKey: string; inputHash: string; paramsHash: string }> {
  const canonical = stableStringify(params);
  const paramsHash = await sha256Hex(canonical);
  const inputHash = paramsHash;
  const scopePart = scope === "tenant" ? tenantId ?? "none" : "global";
  const cacheKey = `${toolSlug}@${toolVersion}:${scopePart}:${paramsHash}`;
  return { cacheKey, inputHash, paramsHash };
}

function stableStringify(v: unknown): string {
  if (v === null || typeof v !== "object") return JSON.stringify(v);
  if (Array.isArray(v)) return `[${v.map(stableStringify).join(",")}]`;
  const keys = Object.keys(v as object).sort();
  return `{${keys.map((k) => JSON.stringify(k) + ":" + stableStringify((v as any)[k])).join(",")}}`;
}

export function computeBackoffMs(policy: RetryPolicy | undefined, attempt: number): number {
  const p = policy ?? DEFAULT_RETRY;
  const raw = p.baseMs * Math.pow(p.factor, Math.max(0, attempt - 1));
  const capped = Math.min(p.maxMs, raw);
  return Math.floor(Math.random() * capped);
}
