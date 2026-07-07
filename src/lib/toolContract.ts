import type { LucideIcon } from "lucide-react";
import type { ZodTypeAny } from "zod";

/**
 * Tool categories mirror the routes under src/pages/**.
 * Add new ones sparingly and reuse existing category ids where possible.
 */
export type ToolCategory =
  | "pdf"
  | "image"
  | "video"
  | "audio"
  | "text"
  | "developer"
  | "data"
  | "design"
  | "productivity"
  | "security"
  | "playground";

/**
 * Where the actual work happens. All are client-side (privacy commitment).
 * `ai` indicates the tool calls the Lovable AI Gateway (server-side auth only, no data retention).
 */
export type ToolEngine = "wasm" | "worker" | "canvas" | "dom" | "ai";

export interface ToolIO {
  /** Human label, e.g. "PDF file", "Text". */
  label: string;
  /** MIME accept list for file inputs, undefined for text-only. */
  accept?: string[];
  /** Whether multiple items are allowed. */
  multiple?: boolean;
  /** Max size in MB for a single item; enforced by the shell. */
  maxSizeMb?: number;
}

export interface ToolLimits {
  /** Max simultaneous files. Defaults to 20 for batch tools, 1 for single. */
  maxFiles?: number;
  /** Total upload budget across all files, MB. */
  totalSizeMb?: number;
  /** Wall-clock timeout the shell will surface as a cancel prompt (seconds). */
  timeoutSeconds?: number;
}

export interface ToolTelemetry {
  /** Stable name used in tool_usage + analytics. Must match the DB row. */
  name: string;
  /** Emit tool.error events with a redacted stack. Default true. */
  reportErrors?: boolean;
}

export interface ToolFAQ {
  question: string;
  answer: string;
}

/**
 * The contract every enterprise-grade tool ships with. Consumed by
 * ToolQualityShell to enforce input validation, size limits, cancellation,
 * retry, telemetry, error handling, and SEO.
 */
export interface ToolContract<TInput = unknown, TOutput = unknown> {
  id: string;
  slug: string;
  title: string;
  description: string;
  category: ToolCategory;
  engine: ToolEngine;
  icon: LucideIcon;
  colorClass: string;

  inputs: ToolIO[];
  outputs: ToolIO[];
  limits?: ToolLimits;
  telemetry: ToolTelemetry;

  /** Optional Zod schema for text/config inputs, validated before run. */
  inputSchema?: ZodTypeAny;

  /** Runtime entrypoint. Receives an AbortSignal for cancellation. */
  run?: (input: TInput, signal: AbortSignal) => Promise<TOutput>;

  docsUrl?: string;
  faqs?: ToolFAQ[];

  /** Feature flags this tool respects. */
  requires?: {
    auth?: boolean;
    premium?: boolean;
  };
}

export type AnyToolContract = ToolContract<any, any>;
