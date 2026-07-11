import { useCallback, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";
import { logger } from "@/lib/logger";
import { getCorrelationId } from "@/lib/correlation";
import { isTelemetryAllowed } from "@/hooks/useTelemetryConsent";

export type ToolEvent = "tool.start" | "tool.success" | "tool.error" | "tool.cancel";

interface EmitOptions {
  toolName: string;
  event: ToolEvent;
  durationMs?: number;
  bytesIn?: number;
  bytesOut?: number;
  errorCode?: string;
  errorMessage?: string;
}

/**
 * Standard tool telemetry. Wraps supabase.tool_usage inserts + structured logs.
 * All events carry the current correlation id so a full run is traceable end-to-end.
 */
export const useToolTelemetry = (toolName: string) => {
  const startedAt = useRef<number | null>(null);

  const emit = useCallback(async (opts: Omit<EmitOptions, "toolName">) => {
    const correlationId = getCorrelationId();
    const payload = { ...opts, toolName, correlationId };

    logger.info(`[telemetry] ${opts.event}`, payload);

    // Respect user consent | local logs are fine, network insert is gated.
    if (!isTelemetryAllowed()) return;

    // Only success triggers a tool_usage row; cancel/start are client-only.
    // Fire-and-forget: use getSession() (local read) instead of getUser() (network),
    // and never block the tool on the insert.
    if (opts.event === "tool.success") {
      void (async () => {
        try {
          const { data: { session } } = await supabase.auth.getSession();
          await supabase.from("tool_usage").insert({
            tool_name: toolName,
            user_id: session?.user?.id ?? null,
          });
        } catch (err) {
          logger.warn("[telemetry] tool_usage insert failed", { toolName, err: String(err) });
        }
      })();
    }
  }, [toolName]);

  const start = useCallback(async (bytesIn?: number) => {
    startedAt.current = performance.now();
    await emit({ event: "tool.start", bytesIn });
  }, [emit]);

  const success = useCallback(async (bytesOut?: number) => {
    const durationMs = startedAt.current ? Math.round(performance.now() - startedAt.current) : undefined;
    await emit({ event: "tool.success", durationMs, bytesOut });
    startedAt.current = null;
  }, [emit]);

  const error = useCallback(async (errorCode: string, errorMessage: string) => {
    const durationMs = startedAt.current ? Math.round(performance.now() - startedAt.current) : undefined;
    await emit({ event: "tool.error", durationMs, errorCode, errorMessage });
    startedAt.current = null;
  }, [emit]);

  const cancel = useCallback(async () => {
    const durationMs = startedAt.current ? Math.round(performance.now() - startedAt.current) : undefined;
    await emit({ event: "tool.cancel", durationMs });
    startedAt.current = null;
  }, [emit]);

  return { start, success, error, cancel };
};
