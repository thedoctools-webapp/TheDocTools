import { AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface ErrorStateProps {
  title?: string;
  description?: string;
  correlationId?: string;
  onRetry?: () => void;
  className?: string;
}

/**
 * Standardized error state. Surfaces a correlation id when available so
 * users can share it with support without exposing internals.
 */
const ErrorState = ({
  title = "Something went wrong",
  description = "Please try again. If the problem persists, contact support.",
  correlationId,
  onRetry,
  className,
}: ErrorStateProps) => (
  <div
    role="alert"
    className={cn(
      "flex flex-col items-center justify-center text-center px-6 py-10 rounded-lg border border-destructive/30 bg-destructive/5 animate-fade-in",
      className,
    )}
  >
    <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-destructive/10 text-destructive">
      <AlertTriangle className="h-6 w-6" aria-hidden="true" />
    </div>
    <h3 className="font-display text-lg font-semibold text-foreground">{title}</h3>
    <p className="mt-1 max-w-sm text-sm text-muted-foreground">{description}</p>
    {correlationId && (
      <code className="mt-3 rounded bg-muted px-2 py-1 text-[10px] font-mono text-muted-foreground">
        ref: {correlationId}
      </code>
    )}
    {onRetry && (
      <Button onClick={onRetry} variant="outline" className="mt-4">
        Try again
      </Button>
    )}
  </div>
);

export default ErrorState;
