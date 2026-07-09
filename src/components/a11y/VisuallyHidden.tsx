// Wave G - VisuallyHidden text (renders in the DOM, hidden visually).
// Use for icon-only buttons that need an accessible name without a
// visible label, or for supplementary text screen readers should read.
import * as React from "react";
import { cn } from "@/lib/utils";

export const VisuallyHidden = React.forwardRef<HTMLSpanElement, React.HTMLAttributes<HTMLSpanElement>>(
  ({ className, ...props }, ref) => (
    <span ref={ref} className={cn("sr-only", className)} {...props} />
  ),
);
VisuallyHidden.displayName = "VisuallyHidden";
