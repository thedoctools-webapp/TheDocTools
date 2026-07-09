// Wave I - Canonical StatCard used across dashboards, admin, and marketing.
// Replaces per-page one-off stat blocks (see StatsBar.tsx, dashboard/StatCard.tsx,
// admin panels) so the label / value / delta typography and spacing stay in
// sync. Kept intentionally small - larger analytics widgets should compose
// this primitive rather than reimplement it.
import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { ArrowDown, ArrowRight, ArrowUp, type LucideIcon } from "lucide-react";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";

const trendVariants = cva("inline-flex items-center gap-1 text-xs font-medium", {
  variants: {
    tone: {
      neutral: "text-muted-foreground",
      positive: "text-success",
      negative: "text-danger",
    },
  },
  defaultVariants: { tone: "neutral" },
});

export interface StatCardProps extends VariantProps<typeof trendVariants> {
  label: React.ReactNode;
  value: React.ReactNode;
  /** e.g. "+12.4%" or "3 vs last week". Renders next to a trend arrow. */
  delta?: React.ReactNode;
  /** Direction of the delta - drives icon + color when tone is unset. */
  trend?: "up" | "down" | "flat";
  /** Small helper text under the value. */
  hint?: React.ReactNode;
  icon?: LucideIcon;
  className?: string;
  /** Skeleton while data is loading. */
  loading?: boolean;
}

export function StatCard({ label, value, delta, trend, hint, icon: Icon, tone, className, loading }: StatCardProps) {
  const resolvedTone: "neutral" | "positive" | "negative" =
    tone ?? (trend === "up" ? "positive" : trend === "down" ? "negative" : "neutral");
  const TrendIcon = trend === "up" ? ArrowUp : trend === "down" ? ArrowDown : ArrowRight;

  return (
    <Card elevation="surface" className={cn("p-5", className)}>
      <div className="flex items-start justify-between gap-3">
        <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</p>
        {Icon ? <Icon className="h-4 w-4 text-muted-foreground" aria-hidden="true" /> : null}
      </div>
      <div className="mt-3 flex items-baseline gap-2">
        {loading ? (
          <span className="inline-block h-7 w-24 animate-pulse rounded bg-muted" aria-hidden="true" />
        ) : (
          <span className="font-display text-2xl font-semibold tracking-tight text-foreground tabular-nums">
            {value}
          </span>
        )}
        {delta && !loading ? (
          <span className={trendVariants({ tone: resolvedTone })}>
            <TrendIcon className="h-3 w-3" aria-hidden="true" />
            {delta}
          </span>
        ) : null}
      </div>
      {hint ? <p className="mt-1 text-xs text-muted-foreground">{hint}</p> : null}
    </Card>
  );
}
