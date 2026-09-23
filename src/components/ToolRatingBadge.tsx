// Wave 7: Compact rating badge for tool cards / headers.
import { Star } from "lucide-react";
import { useToolRatingSummary } from "@/hooks/useToolDiscovery";

interface ToolRatingBadgeProps {
  toolId: string;
  showCount?: boolean;
  className?: string;
}

export default function ToolRatingBadge({
  toolId,
  showCount = true,
  className,
}: ToolRatingBadgeProps) {
  const { data } = useToolRatingSummary(toolId);
  if (!data || data.count === 0) return null;
  return (
    <span
      role="img"
      className={`inline-flex items-center gap-1 text-xs text-muted-foreground ${className ?? ""}`}
      aria-label={`Rated ${data.average.toFixed(1)} of 5 from ${data.count} reviews`}
    >
      <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" aria-hidden />
      <span className="font-medium text-foreground">{data.average.toFixed(1)}</span>
      {showCount && <span>({data.count})</span>}
    </span>
  );
}
