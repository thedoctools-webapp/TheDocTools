import { useCallback, useRef } from "react";
import { toast } from "sonner";
import { useToolTelemetry } from "@/hooks/useToolTelemetry";
import { logger } from "@/lib/logger";
import { beginToolRun, endToolRun, ToolCancelledError } from "@/lib/toolCancel";

interface RunOptions {
  bytesIn?: number;
  errorToast?: string;
  /** Called when the user clicks "Retry" on the error toast. Defaults to re-invoking the previous work fn. */
  onRetry?: () => void;
}

/**
 * Minimal telemetry + error wrapper for existing tool pages. Preserves the
 * page's own progress UI (ProcessingView, DownloadResult, etc.) and emits
 * standard tool.start / tool.success / tool.error events plus a consistent
 * error toast with a Retry action for one-click recovery.
 */
export const useToolRun = (toolName: string) => {
  const telemetry = useToolTelemetry(toolName);
  const lastRunRef = useRef<(() => Promise<unknown>) | null>(null);
  const lastOptsRef = useRef<RunOptions>({});

  const run = useCallback(async <T,>(
    work: () => Promise<T>,
    opts: RunOptions = {},
  ): Promise<T | undefined> => {
    lastRunRef.current = work as () => Promise<unknown>;
    lastOptsRef.current = opts;

    await telemetry.start(opts.bytesIn);
    const signal = beginToolRun();
    try {
      const aborted = new Promise<never>((_, rej) => {
        signal.addEventListener("abort", () => rej(new ToolCancelledError()), { once: true });
      });
      const result = await Promise.race([work(), aborted]);
      await telemetry.success();
      return result;
    } catch (err: unknown) {
      if (signal.aborted) {
        toast.info("Cancelled. Nothing was saved.");
        return undefined;
      }
      const e = err as { message?: string; code?: string; name?: string };
      const message = e?.message ?? "Unknown error";
      const code = e?.code ?? e?.name ?? "TOOL_ERROR";
      logger.error(`[tool:${toolName}] ${code}`, { err: message });
      await telemetry.error(code, message);

      const retryHandler =
        opts.onRetry ??
        (lastRunRef.current
          ? () => {
              const fn = lastRunRef.current;
              if (fn) void fn();
            }
          : undefined);

      toast.error(opts.errorToast ?? "This run failed", {
        description: message,
        action: retryHandler
          ? { label: "Retry", onClick: retryHandler }
          : undefined,
      });
      return undefined;
    } finally {
      endToolRun();
    }
  }, [toolName, telemetry]);

  return { run };
};
