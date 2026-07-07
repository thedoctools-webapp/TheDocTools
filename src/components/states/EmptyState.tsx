import type { LucideIcon } from "lucide-react";
import { Inbox } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface EmptyStateProps {
  icon?: LucideIcon;
  title: string;
  description?: string;
  actionLabel?: string;
  onAction?: () => void;
  className?: string;
}

/**
 * Standardized empty state. Use anywhere a list/panel has no data yet.
 */
const EmptyState = ({
  icon: Icon = Inbox,
  title,
  description,
  actionLabel,
  onAction,
  className,
}: EmptyStateProps) => (
  <div
    role="status"
    className={cn(
      "flex flex-col items-center justify-center text-center px-6 py-12 rounded-lg border border-dashed border-border bg-muted/30 animate-fade-in",
      className,
    )}
  >
    <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-muted text-muted-foreground">
      <Icon className="h-6 w-6" aria-hidden="true" />
    </div>
    <h3 className="font-display text-lg font-semibold text-foreground">{title}</h3>
    {description && (
      <p className="mt-1 max-w-sm text-sm text-muted-foreground">{description}</p>
    )}
    {actionLabel && onAction && (
      <Button onClick={onAction} variant="outline" className="mt-4">
        {actionLabel}
      </Button>
    )}
  </div>
);

export default EmptyState;
