import { useCallback } from "react";
import { toast } from "sonner";
import { useToolTelemetry } from "@/hooks/useToolTelemetry";
import { logger } from "@/lib/logger";

interface RunOptions {
  bytesIn?: number;
  errorToast?: string;
}

/**
 * Minimal telemetry + error wrapper for existing tool pages. Preserves the
 * page's own progress UI (ProcessingView, DownloadResult, etc.) and just
 * emits standard tool.start / tool.success / tool.error events plus a
 * consistent error toast + logger call.
 *
 * Use when full ToolQualityShell adoption is not warranted yet.
 */
export const useToolRun = (toolName: string) => {
  const telemetry = useToolTelemetry(toolName);

  const run = useCallback(async <T,>(
    work: () => Promise<T>,
    opts: RunOptions = {},
  ): Promise<T | undefined> => {
    await telemetry.start(opts.bytesIn);
    try {
      const result = await work();
      await telemetry.success();
      return result;
    } catch (err: any) {
      const message = err?.message ?? "Unknown error";
      const code = err?.code ?? err?.name ?? "TOOL_ERROR";
      logger.error(`[tool:${toolName}] ${code}`, { err: message });
      await telemetry.error(code, message);
      toast.error(opts.errorToast ?? "This run failed", { description: message });
      return undefined;
    }
  }, [toolName, telemetry]);

  return { run };
};
