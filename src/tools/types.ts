// Shared contract for every tool under src/tools/<slug>/.
// Configs must stay plain data (no React, no heavy imports) so the registry
// can be read by Node scripts (sitemap, QA) and by the home page cheaply.

export type ToolTier = "free" | "pro" | "team";
export type PrivacyMode = "local" | "hybrid" | "server";

export interface ToolFaq { q: string; a: string }

export interface ToolConfig {
  name: string;
  slug: string;              // URL slug, route is `/${slug}`
  category: string;          // matches a label in src/lib/toolCategories
  description: string;
  tier: ToolTier;
  keywords: string[];
  faq: ToolFaq[];
  howToSteps: string[];
  related: string[];         // slugs of related tools
  /** Omit long guide, feedback and next-step sections while keeping the tool's own related links. */
  compactPage?: boolean;
  privacy: PrivacyMode;
  /** For a tool that is not fully local: one plain sentence saying what leaves the device and where it goes. Pages show it instead of the "no upload" wording. */
  outside?: string;
  /** batch: the engine runs once per file; several outputs are delivered as one ZIP. */
  input: { accept: string; multiple: boolean; minFiles?: number; maxFiles?: number; maxSizeMb?: number; batch?: boolean };
  /** prefix: batch tools name each output `${prefix}${originalName}`. label: the saved type as shown on the page, when it is not always the type of fileName. */
  output: { mime: string; fileName: string; prefix?: string; label?: string };
}

export interface EngineLogger {
  info(msg: string, data?: unknown): void;
  warn(msg: string, data?: unknown): void;
  error(msg: string, data?: unknown): void;
}

export interface EngineContext {
  onProgress(percent: number, message?: string): void;
  signal: AbortSignal;
  logger: EngineLogger;
}

export interface EngineSuccess<T = Uint8Array> {
  ok: true;
  data: T;
  stats: { bytesIn: number; bytesOut: number; itemsIn: number; itemsOut?: number; note?: string };
  /** Several named outputs from one run (e.g. Split PDF). The shell zips them when there is more than one. */
  files?: { name: string; data: Uint8Array; mime?: string }[];
  /** Read-only tools (extractors, checkers) show their findings on screen as a table; data is the downloadable copy. */
  report?: ToolReport;
}
export interface EngineFailure {
  ok: false;
  error: { code: "cancelled" | "invalid_input" | "processing_failed"; message: string };
}
export type EngineResult<T = Uint8Array> = EngineSuccess<T> | EngineFailure;

export interface ToolReport { title: string; headers: string[]; rows: string[][]; empty?: string }

/** Engine input for file tools: raw bytes keep engines DOM-free and Node-testable. */
export interface FileInput { name: string; bytes: Uint8Array }

export const silentLogger: EngineLogger = { info() {}, warn() {}, error() {} };

export function throwIfAborted(signal: AbortSignal) {
  if (signal.aborted) {
    const e = new Error("Cancelled");
    e.name = "AbortError";
    throw e;
  }
}
