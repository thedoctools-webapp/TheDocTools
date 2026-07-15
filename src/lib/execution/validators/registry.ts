// Per-tool schema registry.
// Each entry defines the input Zod schema, file/size constraints, quota key,
// rate-limit bucket, AI credit cost, retry policy, and cache TTL.
import { z } from "zod";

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

export interface ToolSchema {
  slug: string;
  version: string;
  title: string;
  input: z.ZodTypeAny;
  files?: { maxBytes?: number; maxCount?: number; mimeAllowlist?: string[] };
  quota?: { key: string; costPerRun?: number; monthlyLimit?: number };
  rateLimit?: { bucket: string; perMinute: number; perHour?: number };
  aiCredits?: { cost: number; model?: string };
  retry?: RetryPolicy;
  cache?: CachePolicy;
  priorityHint?: "realtime" | "high" | "normal" | "low" | "batch";
  serverOnly?: boolean;
}

const DEFAULT_RETRY: RetryPolicy = {
  maxAttempts: 5,
  baseMs: 1000,
  factor: 2,
  maxMs: 60_000,
  retryableCodes: ["worker_error", "timeout", "upstream_5xx", "network_error"],
};

const registry = new Map<string, ToolSchema>();

export function registerTool(schema: ToolSchema) {
  registry.set(schema.slug, { retry: DEFAULT_RETRY, ...schema });
}

export function getToolSchema(slug: string): ToolSchema | undefined {
  return registry.get(slug);
}

export function listToolSchemas(): ToolSchema[] {
  return Array.from(registry.values());
}

export function computeBackoffMs(policy: RetryPolicy, attempt: number): number {
  const raw = policy.baseMs * Math.pow(policy.factor, Math.max(0, attempt - 1));
  const capped = Math.min(policy.maxMs, raw);
  // full jitter
  return Math.floor(Math.random() * capped);
}

// ---- default registrations ----
registerTool({
  slug: "pdf-merge",
  version: "1.0.0",
  title: "Merge PDFs",
  input: z.object({
    files: z.array(z.string().uuid()).min(2).max(50),
    output_name: z.string().min(1).max(200).optional(),
  }),
  files: { maxCount: 50, maxBytes: 200 * 1024 * 1024, mimeAllowlist: ["application/pdf"] },
  quota: { key: "pdf.merge", costPerRun: 1, monthlyLimit: 5000 },
  rateLimit: { bucket: "pdf.merge", perMinute: 30, perHour: 300 },
  retry: { maxAttempts: 3, baseMs: 500, factor: 2, maxMs: 15_000 },
  cache: { enabled: false, ttlSeconds: 0, scope: "tenant" },
  priorityHint: "high",
});

registerTool({
  slug: "pdf-split",
  version: "1.0.0",
  title: "Split PDF",
  input: z.object({
    file: z.string().uuid(),
    ranges: z.array(z.object({ from: z.number().int().min(1), to: z.number().int().min(1) })).min(1),
  }),
  files: { maxCount: 1, maxBytes: 200 * 1024 * 1024, mimeAllowlist: ["application/pdf"] },
  quota: { key: "pdf.split", costPerRun: 1, monthlyLimit: 5000 },
  rateLimit: { bucket: "pdf.split", perMinute: 30 },
  retry: { maxAttempts: 3, baseMs: 500, factor: 2, maxMs: 15_000 },
  cache: { enabled: false, ttlSeconds: 0, scope: "tenant" },
  priorityHint: "high",
});

registerTool({
  slug: "ai-summarize",
  version: "1.0.0",
  title: "AI Summarize",
  input: z.object({
    text: z.string().min(1).max(200_000),
    style: z.enum(["bullet", "paragraph", "tldr"]).default("bullet"),
  }),
  quota: { key: "ai.summarize", costPerRun: 1, monthlyLimit: 1000 },
  rateLimit: { bucket: "ai.summarize", perMinute: 10, perHour: 100 },
  aiCredits: { cost: 5, model: "google/gemini-2.5-flash" },
  retry: { maxAttempts: 4, baseMs: 2000, factor: 2, maxMs: 30_000, retryableCodes: ["upstream_5xx", "rate_limited", "timeout"] },
  cache: { enabled: true, ttlSeconds: 3600, scope: "tenant" },
  priorityHint: "normal",
  serverOnly: true,
});
