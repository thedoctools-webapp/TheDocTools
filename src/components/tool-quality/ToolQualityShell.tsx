import { useEffect, useMemo, useRef, useState } from "react";
import { AlertTriangle, XCircle } from "lucide-react";
import { toast } from "sonner";
import ToolPageLayout from "@/components/ToolPageLayout";
import { Button } from "@/components/ui/button";
import { LoadingState, ErrorState } from "@/components/states";
import { useToolTelemetry } from "@/hooks/useToolTelemetry";
import { getCorrelationId, rotateCorrelationId } from "@/lib/correlation";
import { logger } from "@/lib/logger";
import type { AnyToolContract, ToolIO } from "@/lib/toolContract";

type Status = "idle" | "running" | "success" | "error" | "cancelled";

interface ToolQualityShellProps {
  contract: AnyToolContract;
  children: React.ReactNode;
}

/**
 * ToolQualityShell wraps every enterprise-grade tool page with:
 * - Standardized SEO + breadcrumbs (via ToolPageLayout)
 * - Client-side input validation (size + MIME) helpers exposed via context
 * - Cancellation via AbortSignal
 * - Retry + error surface with correlation id
 * - Automatic tool.start / tool.success / tool.error / tool.cancel telemetry
 *
 * Tools that predate the shell keep working; ToolQualityShell is opt-in.
 * Consume the shell via useToolShell() inside children for the run() runner.
 */
const ToolShellContext = /* @__PURE__ */ (() => {
  return null as unknown as React.Context<ToolShellApi | null>;
})();

interface ToolShellApi {
  status: Status;
  progress: number | null;
  correlationId: string | null;
  errorMessage: string | null;
  run: <T>(fn: (signal: AbortSignal) => Promise<T>) => Promise<T | undefined>;
  cancel: () => void;
  reset: () => void;
  validateFiles: (files: File[], input: ToolIO) => { ok: true } | { ok: false; reason: string };
}

// Real context construction (kept below the type alias for a nicer read).
import { createContext, useContext, useCallback } from "react";
const ShellCtx = createContext<ToolShellApi | null>(null);

export const useToolShell = (): ToolShellApi => {
  const ctx = useContext(ShellCtx);
  if (!ctx) throw new Error("useToolShell must be used inside <ToolQualityShell>");
  return ctx;
};

const ToolQualityShell = ({ contract, children }: ToolQualityShellProps) => {
  const telemetry = useToolTelemetry(contract.telemetry.name);
  const [status, setStatus] = useState<Status>("idle");
  const [progress, setProgress] = useState<number | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [correlationId, setCorrelationId] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const validateFiles = useCallback((files: File[], input: ToolIO) => {
    const { maxSizeMb, accept, multiple } = input;
    if (!multiple && files.length > 1) {
      return { ok: false as const, reason: "Only one file is allowed for this tool." };
    }
    const maxFiles = contract.limits?.maxFiles;
    if (maxFiles && files.length > maxFiles) {
      return { ok: false as const, reason: `Up to ${maxFiles} files allowed.` };
    }
    for (const f of files) {
      if (maxSizeMb && f.size > maxSizeMb * 1024 * 1024) {
        return { ok: false as const, reason: `${f.name} exceeds ${maxSizeMb} MB.` };
      }
      if (accept && accept.length > 0) {
        const ok = accept.some((a) => f.type === a || (a.endsWith("/*") && f.type.startsWith(a.slice(0, -1))));
        if (!ok) return { ok: false as const, reason: `${f.name} is not a supported type.` };
      }
    }
    const totalMb = contract.limits?.totalSizeMb;
    if (totalMb) {
      const total = files.reduce((s, f) => s + f.size, 0) / (1024 * 1024);
      if (total > totalMb) return { ok: false as const, reason: `Total upload exceeds ${totalMb} MB.` };
    }
    return { ok: true as const };
  }, [contract.limits]);

  const run = useCallback(async <T,>(fn: (signal: AbortSignal) => Promise<T>): Promise<T | undefined> => {
    const controller = new AbortController();
    abortRef.current = controller;
    const cid = rotateCorrelationId();
    setCorrelationId(cid);
    setErrorMessage(null);
    setProgress(null);
    setStatus("running");
    await telemetry.start();
    try {
      const result = await fn(controller.signal);
      if (controller.signal.aborted) {
        setStatus("cancelled");
        await telemetry.cancel();
        return undefined;
      }
      setStatus("success");
      await telemetry.success();
      return result;
    } catch (err: any) {
      if (controller.signal.aborted) {
        setStatus("cancelled");
        await telemetry.cancel();
        return undefined;
      }
      const message = err?.message ?? "Unknown error";
      const code = err?.code ?? err?.name ?? "TOOL_ERROR";
      setStatus("error");
      setErrorMessage(message);
      logger.error(`[tool:${contract.telemetry.name}] ${code}`, { err: message, correlationId: cid });
      await telemetry.error(code, message);
      toast.error("Something went wrong", { description: message });
      return undefined;
    } finally {
      abortRef.current = null;
    }
  }, [contract.telemetry.name, telemetry]);

  const cancel = useCallback(() => {
    abortRef.current?.abort();
  }, []);

  const reset = useCallback(() => {
    setStatus("idle");
    setProgress(null);
    setErrorMessage(null);
    setCorrelationId(null);
  }, []);

  // Cancel on unmount so in-flight work does not leak.
  useEffect(() => () => { abortRef.current?.abort(); }, []);

  const api = useMemo<ToolShellApi>(() => ({
    status, progress, correlationId, errorMessage,
    run, cancel, reset, validateFiles,
  }), [status, progress, correlationId, errorMessage, run, cancel, reset, validateFiles]);

  return (
    <ToolPageLayout
      title={contract.title}
      description={contract.description}
      icon={contract.icon}
      colorClass={contract.colorClass}
    >
      <ShellCtx.Provider value={api}>
        {status === "running" && (
          <div className="mb-6 flex items-center justify-between rounded-lg border border-border bg-muted/40 px-4 py-3">
            <div className="flex items-center gap-3 text-sm text-muted-foreground">
              <LoadingState size="sm" label="" className="!py-0 !gap-0 flex-row" />
              <span>Working{progress != null ? ` - ${progress}%` : "..."}</span>
            </div>
            <Button variant="ghost" size="sm" onClick={cancel} aria-label="Cancel operation">
              <XCircle className="mr-1 h-4 w-4" /> Cancel
            </Button>
          </div>
        )}
        {status === "error" && errorMessage && (
          <ErrorState
            title="This run failed"
            description={errorMessage}
            correlationId={correlationId ?? undefined}
            onRetry={reset}
            className="mb-6"
          />
        )}
        {status === "cancelled" && (
          <div className="mb-6 flex items-center gap-2 rounded-lg border border-border bg-muted/40 px-4 py-3 text-sm text-muted-foreground">
            <AlertTriangle className="h-4 w-4" /> Run cancelled.
          </div>
        )}
        {children}
      </ShellCtx.Provider>
    </ToolPageLayout>
  );
};

export default ToolQualityShell;
