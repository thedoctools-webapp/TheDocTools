// Wave 3: QuotaChip
// Small badge that shows monthly usage/limit for the current tool, and blocks
// its parent submit button by wrapping the child in a disabled overlay when
// the quota is exhausted.
import { AlertCircle, Gauge } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { useQuota } from "@/hooks/useQuota";
import { cn } from "@/lib/utils";

interface QuotaChipProps {
  toolSlug: string;
  className?: string;
}

export default function QuotaChip({ toolSlug, className }: QuotaChipProps) {
  const q = useQuota(toolSlug);
  if (q.loading) return null;

  const variant = q.exhausted ? "destructive" : q.limit && q.remaining! < q.limit * 0.2 ? "secondary" : "outline";
  const Icon = q.exhausted ? AlertCircle : Gauge;
  const label = q.limit == null
    ? `${q.used} runs this month`
    : q.exhausted
      ? `Monthly quota reached (${q.used}/${q.limit})`
      : `${q.used}/${q.limit} runs this month`;

  return (
    <Badge variant={variant as any} className={cn("gap-1", className)} aria-live="polite">
      <Icon className="h-3 w-3" aria-hidden="true" />
      <span>{label}</span>
    </Badge>
  );
}
