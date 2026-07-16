// Small quota widget for headers, drawers, or settings pages.
import { useFileQuota } from "@/hooks/useFileAssets";
import { Progress } from "@/components/ui/progress";

function fmt(n: number) {
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(0)} KB`;
  if (n < 1024 * 1024 * 1024) return `${(n / 1024 / 1024).toFixed(1)} MB`;
  return `${(n / 1024 / 1024 / 1024).toFixed(2)} GB`;
}

export function QuotaMeter({ compact = false }: { compact?: boolean }) {
  const { quota, loading } = useFileQuota();
  if (loading || !quota) return null;
  const pct = Math.min(100, Math.round((quota.used_bytes / Math.max(1, quota.quota_bytes)) * 100));
  return (
    <div className={compact ? "text-xs" : "space-y-1 text-sm"}>
      <div className="flex justify-between text-muted-foreground">
        <span>Storage</span>
        <span>{fmt(quota.used_bytes)} / {fmt(quota.quota_bytes)}</span>
      </div>
      <Progress value={pct} className={compact ? "h-1" : "h-2"} />
    </div>
  );
}

export default QuotaMeter;
