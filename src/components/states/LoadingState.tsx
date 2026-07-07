import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

interface LoadingStateProps {
  label?: string;
  className?: string;
  size?: "sm" | "md" | "lg";
}

const sizes = {
  sm: "h-4 w-4",
  md: "h-6 w-6",
  lg: "h-8 w-8",
};

/**
 * Standardized loading state with reduced-motion respect (Tailwind's animate-spin
 * is disabled automatically under `motion-reduce`).
 */
const LoadingState = ({ label = "Loading...", className, size = "md" }: LoadingStateProps) => (
  <div
    role="status"
    aria-live="polite"
    aria-busy="true"
    className={cn("flex flex-col items-center justify-center gap-3 py-10 text-muted-foreground", className)}
  >
    <Loader2 className={cn(sizes[size], "animate-spin motion-reduce:animate-none text-primary")} aria-hidden="true" />
    <span className="text-sm">{label}</span>
  </div>
);

export default LoadingState;
