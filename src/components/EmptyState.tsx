// Wave E - Canonical empty-state primitive. Replaces the ad-hoc "no results"
// blocks scattered across the app with one accessible, tokenized surface
// that includes an icon, headline, description, and optional primary /
// secondary actions.
import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

const emptyVariants = cva(
  "flex flex-col items-center justify-center gap-4 text-center",
  {
    variants: {
      size: {
        sm: "py-8",
        md: "py-12",
        lg: "py-20",
      },
      surface: {
        none: "",
        card: "rounded-xl border bg-card px-6",
      },
    },
    defaultVariants: { size: "md", surface: "none" },
  },
);

export interface EmptyStateProps
  extends Omit<React.HTMLAttributes<HTMLDivElement>, "title">,
    VariantProps<typeof emptyVariants> {
  icon?: LucideIcon;
  title: React.ReactNode;
  description?: React.ReactNode;
  primaryAction?: React.ReactNode;
  secondaryAction?: React.ReactNode;
  illustration?: React.ReactNode;
}

export const EmptyState = React.forwardRef<HTMLDivElement, EmptyStateProps>(
  (
    { icon: Icon, title, description, primaryAction, secondaryAction, illustration, size, surface, className, ...props },
    ref,
  ) => (
    <div ref={ref} role="status" className={cn(emptyVariants({ size, surface, className }))} {...props}>
      {illustration ? (
        <div aria-hidden="true">{illustration}</div>
      ) : Icon ? (
        <div
          aria-hidden="true"
          className="flex h-14 w-14 items-center justify-center rounded-full bg-muted text-muted-foreground"
        >
          <Icon className="h-6 w-6" strokeWidth={1.75} />
        </div>
      ) : null}
      <div className="space-y-1.5">
        <h3 className="font-display text-lg font-semibold tracking-tight text-foreground">{title}</h3>
        {description ? (
          <p className="mx-auto max-w-sm text-sm leading-relaxed text-muted-foreground">{description}</p>
        ) : null}
      </div>
      {(primaryAction || secondaryAction) && (
        <div className="mt-1 flex flex-wrap items-center justify-center gap-2">
          {primaryAction}
          {secondaryAction}
        </div>
      )}
    </div>
  ),
);
EmptyState.displayName = "EmptyState";

export default EmptyState;
