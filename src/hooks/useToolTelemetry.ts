// Legacy tool telemetry. Backing table (tool_usage) was removed with the
// analytics module; keep the API surface as no-op stubs so tool pages compile
// until the new telemetry pipeline is built.
import { useCallback, useRef } from "react";
import { logger } from "@/lib/logger";
import { getCorrelationId } from "@/lib/correlation";

export type ToolEvent = "tool.start" | "tool.success" | "tool.error" | "tool.cancel";

export const useToolTelemetry = (toolName: string) => {
  const startedAt = useRef<number | null>(null);

  const emit = useCallback(
    (event: ToolEvent, extra: Record<string, unknown> = {}) => {
      logger.info(`[telemetry] ${event}`, { toolName, correlationId: getCorrelationId(), ...extra });
    },
    [toolName],
  );

  const start = useCallback((bytesIn?: number) => {
    startedAt.current = performance.now();
    emit("tool.start", { bytesIn });
  }, [emit]);

  const success = useCallback((bytesOut?: number) => {
    const durationMs = startedAt.current ? Math.round(performance.now() - startedAt.current) : undefined;
    emit("tool.success", { durationMs, bytesOut });
    startedAt.current = null;
  }, [emit]);

  const error = useCallback((errorCode: string, errorMessage: string) => {
    const durationMs = startedAt.current ? Math.round(performance.now() - startedAt.current) : undefined;
    emit("tool.error", { durationMs, errorCode, errorMessage });
    startedAt.current = null;
  }, [emit]);

  const cancel = useCallback(() => {
    const durationMs = startedAt.current ? Math.round(performance.now() - startedAt.current) : undefined;
    emit("tool.cancel", { durationMs });
    startedAt.current = null;
  }, [emit]);

  return { start, success, error, cancel };
};
