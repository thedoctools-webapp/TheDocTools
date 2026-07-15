// Per-tool schema registry.
// Each entry defines the input Zod schema, file/size constraints, quota key,
// rate-limit bucket, AI credit cost, and priority hint. New tools register
// here to opt into the execution engine's validate() gate.
import { z } from "zod";

export interface ToolSchema {
  slug: string;
  version: string;
  title: string;
  input: z.ZodTypeAny;
  files?: {
    maxBytes?: number;
    maxCount?: number;
    mimeAllowlist?: string[];
  };
  quota?: {
    key: string;
    costPerRun?: number;
  };
  rateLimit?: {
    bucket: string;
    perMinute: number;
    perHour?: number;
  };
  aiCredits?: {
    cost: number;
    model?: string;
  };
  priorityHint?: "realtime" | "high" | "normal" | "low" | "batch";
  serverOnly?: boolean;
}

const registry = new Map<string, ToolSchema>();

export function registerTool(schema: ToolSchema) {
  registry.set(schema.slug, schema);
}

export function getToolSchema(slug: string): ToolSchema | undefined {
  return registry.get(slug);
}

export function listToolSchemas(): ToolSchema[] {
  return Array.from(registry.values());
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
  quota: { key: "pdf.merge", costPerRun: 1 },
  rateLimit: { bucket: "pdf.merge", perMinute: 30, perHour: 300 },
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
  quota: { key: "pdf.split", costPerRun: 1 },
  rateLimit: { bucket: "pdf.split", perMinute: 30 },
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
  quota: { key: "ai.summarize", costPerRun: 1 },
  rateLimit: { bucket: "ai.summarize", perMinute: 10, perHour: 100 },
  aiCredits: { cost: 5, model: "google/gemini-2.5-flash" },
  priorityHint: "normal",
  serverOnly: true,
});
