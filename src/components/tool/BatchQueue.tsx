// Wave J - Batch queue primitive. A shared visualization for tools that
// process many files: shows per-item state (queued / running / success /
// failed), progress, and provides an aria-live region for the overall
// count. Pages own the actual processing loop and just call setState.
import * as React from "react";
import { AlertTriangle, CheckCircle2, Clock, Loader2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";

export type BatchStatus = "queued" | "running" | "success" | "failed";

export interface BatchItem {
  id: string;
  name: string;
  /** 0-100 for `running`; ignored otherwise. */
  progress?: number;
  status: BatchStatus;
  error?: string;
  /** Bytes for optional size display. */
  size?: number;
}

interface BatchQueueProps {
  items: BatchItem[];
  onRemove?: (id: string) => void;
  className?: string;
}

const iconFor: Record<BatchStatus, { Icon: React.ComponentType<{ className?: string }>; cls: string; label: string }> = {
  queued: { Icon: Clock, cls: "text-muted-foreground", label: "Queued" },
  running: { Icon: Loader2, cls: "text-primary animate-spin", label: "Processing" },
  success: { Icon: CheckCircle2, cls: "text-success", label: "Complete" },
  failed: { Icon: AlertTriangle, cls: "text-danger", label: "Failed" },
};

function humanBytes(bytes?: number): string {
  if (!bytes && bytes !== 0) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function BatchQueue({ items, onRemove, className }: BatchQueueProps) {
  const total = items.length;
  const done = items.filter((i) => i.status === "success").length;
  const failed = items.filter((i) => i.status === "failed").length;

  return (
    <div className={cn("space-y-3", className)}>
      <div
        role="status"
        aria-live="polite"
        className="flex items-center justify-between text-xs text-muted-foreground"
      >
        <span>
          {done} of {total} complete{failed ? ` | ${failed} failed` : ""}
        </span>
      </div>
      <ul className="divide-y divide-border overflow-hidden rounded-lg border bg-card">
        {items.map((item) => {
          const meta = iconFor[item.status];
          const { Icon } = meta;
          return (
            <li key={item.id} className="flex items-center gap-3 px-4 py-3 text-sm">
              <Icon className={cn("h-4 w-4 shrink-0", meta.cls)} aria-hidden="true" />
              <div className="min-w-0 flex-1">
                <div className="flex items-baseline justify-between gap-3">
                  <span className="truncate font-medium text-foreground">{item.name}</span>
                  <span className="shrink-0 text-xs text-muted-foreground">
                    {item.status === "failed" && item.error
                      ? item.error
                      : item.size !== undefined
                        ? humanBytes(item.size)
                        : meta.label}
                  </span>
                </div>
                {item.status === "running" ? (
                  <Progress value={item.progress ?? 0} className="mt-2 h-1" />
                ) : null}
              </div>
              {onRemove && item.status !== "running" ? (
                <Button
                  variant="ghost"
                  size="icon-sm"
                  onClick={() => onRemove(item.id)}
                  aria-label={`Remove ${item.name}`}
                >
                  <X className="h-4 w-4" />
                </Button>
              ) : null}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
