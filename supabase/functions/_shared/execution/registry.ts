// Server-side mirror of src/lib/execution/validators/registry.ts.
// Kept in sync manually; source of truth for validate().
import { z } from "npm:zod@3.23.8";
import type { ToolSchemaSpec } from "./validate.ts";

const registry = new Map<string, ToolSchemaSpec>();
const reg = (s: ToolSchemaSpec) => registry.set(s.slug, s);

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
});

export function getToolSchema(slug: string): ToolSchemaSpec | undefined {
  return registry.get(slug);
}

export function listToolSchemas(): ToolSchemaSpec[] {
  return Array.from(registry.values());
}
