import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

interface LoadingStateProps {
  label?: string;
  className?: string;
  size?: "sm" | "md" | "lg";
}

/**
 * Canonical loading indicator used across tools and pages for parity.
 * Pair with <EmptyState /> and <ErrorState /> for full triad coverage.
 */
export function LoadingState({ label = "Loading...", className, size = "md" }: LoadingStateProps) {
  const iconSize = size === "sm" ? "h-4 w-4" : size === "lg" ? "h-8 w-8" : "h-5 w-5";
  return (
    <div
      role="status"
      aria-live="polite"
      className={cn("flex flex-col items-center justify-center gap-3 py-10 text-muted-foreground", className)}
    >
      <Loader2 className={cn(iconSize, "animate-spin text-primary")} aria-hidden="true" />
      <span className="text-sm">{label}</span>
    </div>
  );
}
