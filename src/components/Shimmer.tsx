// Wave F - Shimmer skeleton primitives. Extends the shadcn Skeleton with
// preset shapes (line, block, circle, card) so loading states across the
// app share identical rhythm and radius. Adds `<SkeletonText lines={n} />`
// for text placeholders and honors prefers-reduced-motion.
import * as React from "react";
import { cn } from "@/lib/utils";

export const Shimmer = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  ({ className, ...props }, ref) => (
    <div
      ref={ref}
      aria-hidden="true"
      className={cn(
        "relative overflow-hidden rounded-md bg-muted",
        "before:absolute before:inset-0 before:-translate-x-full before:animate-[shimmer_1.6s_infinite]",
        "before:bg-gradient-to-r before:from-transparent before:via-foreground/5 before:to-transparent",
        "motion-reduce:before:hidden",
        className,
      )}
      {...props}
    />
  ),
);
Shimmer.displayName = "Shimmer";

interface SkeletonTextProps extends React.HTMLAttributes<HTMLDivElement> {
  lines?: number;
  /** Width of the final line; earlier lines are full width. */
  lastLineWidth?: "40" | "50" | "60" | "70" | "80";
}

export function SkeletonText({ lines = 3, lastLineWidth = "60", className, ...props }: SkeletonTextProps) {
  const widthClass: Record<NonNullable<SkeletonTextProps["lastLineWidth"]>, string> = {
    "40": "w-2/5",
    "50": "w-1/2",
    "60": "w-3/5",
    "70": "w-[70%]",
    "80": "w-4/5",
  };
  return (
    <div className={cn("space-y-2", className)} {...props}>
      {Array.from({ length: lines }).map((_, i) => (
        <Shimmer key={i} className={cn("h-3", i === lines - 1 ? widthClass[lastLineWidth] : "w-full")} />
      ))}
    </div>
  );
}

export function SkeletonCard({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={cn("space-y-4 rounded-xl border bg-card p-5", className)} {...props}>
      <div className="flex items-center gap-3">
        <Shimmer className="h-10 w-10 rounded-lg" />
        <div className="flex-1 space-y-2">
          <Shimmer className="h-3 w-1/2" />
          <Shimmer className="h-3 w-3/4" />
        </div>
      </div>
      <SkeletonText lines={2} lastLineWidth="70" />
    </div>
  );
}

export function SkeletonAvatar({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <Shimmer className={cn("h-10 w-10 rounded-full", className)} {...props} />;
}
