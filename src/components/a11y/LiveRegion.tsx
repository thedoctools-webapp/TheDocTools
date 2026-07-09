// Wave G - Live region primitive. Renders an aria-live container that
// screen readers announce when its text changes. Wraps the low-level
// polite/assertive semantics so tool pages can announce async progress
// ("Compressing... 40%", "Done. file.pdf ready") without repeating
// role/politeness plumbing.
import * as React from "react";
import { cn } from "@/lib/utils";

interface LiveRegionProps extends React.HTMLAttributes<HTMLDivElement> {
  politeness?: "polite" | "assertive";
  /** When true, announce every change even if only whitespace differs. */
  atomic?: boolean;
}

export const LiveRegion = React.forwardRef<HTMLDivElement, LiveRegionProps>(
  ({ politeness = "polite", atomic = true, className, ...props }, ref) => (
    <div
      ref={ref}
      role="status"
      aria-live={politeness}
      aria-atomic={atomic}
      className={cn("sr-only", className)}
      {...props}
    />
  ),
);
LiveRegion.displayName = "LiveRegion";
