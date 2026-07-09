// Wave L - Page toolbar. Sits above data tables and record lists to host
// the search input, filters, view toggle, and primary/bulk actions. Keeps
// dashboards, admin panels, and CMS pages using a single toolbar rhythm.
import * as React from "react";
import { cn } from "@/lib/utils";

interface PageToolbarProps {
  children?: React.ReactNode;
  /** Left cluster: search, filters. */
  leading?: React.ReactNode;
  /** Right cluster: primary / bulk actions. */
  trailing?: React.ReactNode;
  /** Bulk-selection banner rendered above the toolbar when count > 0. */
  selectionCount?: number;
  selectionActions?: React.ReactNode;
  onClearSelection?: () => void;
  className?: string;
}

export function PageToolbar({
  children,
  leading,
  trailing,
  selectionCount = 0,
  selectionActions,
  onClearSelection,
  className,
}: PageToolbarProps) {
  return (
    <div className={cn("space-y-2", className)}>
      {selectionCount > 0 ? (
        <div
          role="region"
          aria-label={`${selectionCount} selected`}
          className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-primary/30 bg-primary/5 px-3 py-2 text-sm"
        >
          <span className="font-medium text-foreground">
            {selectionCount} selected
          </span>
          <div className="flex items-center gap-2">
            {selectionActions}
            {onClearSelection ? (
              <button
                type="button"
                onClick={onClearSelection}
                className="rounded-sm px-2 py-1 text-xs text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                Clear
              </button>
            ) : null}
          </div>
        </div>
      ) : null}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2">{leading ?? children}</div>
        {trailing ? <div className="flex flex-wrap items-center gap-2">{trailing}</div> : null}
      </div>
    </div>
  );
}
