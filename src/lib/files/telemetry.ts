// File Platform telemetry helpers.
// Emits structured events for uploads, downloads, and deletes so the
// observability stack can build SLOs (upload success rate, p95 duration).
import { logger } from "@/lib/logger";

export type FileOp = "upload" | "download" | "delete" | "list" | "quota";
export type FileOpOutcome = "success" | "error";

export interface FileEventPayload {
  op: FileOp;
  outcome: FileOpOutcome;
  duration_ms: number;
  bytes?: number;
  bucket?: string;
  asset_id?: string;
  error_code?: string;
}

export function trackFileOp(payload: FileEventPayload): void {
  const { outcome, op, ...rest } = payload;
  const msg = `file.${op}.${outcome}`;
  if (outcome === "error") {
    logger.warn(msg, { code: `file_${op}_error`, context: rest });
  } else {
    logger.info(msg, { context: rest });
  }
}

export async function withTiming<T>(
  op: FileOp,
  fn: () => Promise<T>,
  extra: Omit<FileEventPayload, "op" | "outcome" | "duration_ms"> = {},
): Promise<T> {
  const t0 = performance.now();
  try {
    const out = await fn();
    trackFileOp({ op, outcome: "success", duration_ms: Math.round(performance.now() - t0), ...extra });
    return out;
  } catch (e) {
    trackFileOp({
      op,
      outcome: "error",
      duration_ms: Math.round(performance.now() - t0),
      error_code: (e as Error).message?.slice(0, 80),
      ...extra,
    });
    throw e;
  }
}
