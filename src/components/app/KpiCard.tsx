// Phase 2 | KPI card used by every role Overview. Never a blank page.
import type { LucideIcon } from "lucide-react";

interface KpiCardProps {
  label: string;
  value: string | number;
  hint?: string;
  icon?: LucideIcon;
}

const KpiCard = ({ label, value, hint, icon: Icon }: KpiCardProps) => (
  <div className="rounded-xl border bg-card p-4">
    <div className="flex items-center justify-between gap-2">
      <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
        {label}
      </span>
      {Icon && <Icon className="h-4 w-4 text-primary" aria-hidden="true" />}
    </div>
    <p className="mt-2 font-display text-2xl font-bold tabular-nums text-foreground">{value}</p>
    {hint && <p className="mt-1 text-xs text-muted-foreground">{hint}</p>}
  </div>
);

export default KpiCard;
