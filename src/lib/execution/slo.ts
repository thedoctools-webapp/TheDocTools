// Wave 4: SLO thresholds mirrored from ops/slo/execution.yml.
// Client-side source of truth for gauge coloring on the admin console.
// Keep in sync with the YAML manually; a linter script can diff both.

export type Direction = "ge" | "le";

export interface SloTarget {
  key: string;
  label: string;
  unit: "%" | "ms" | "s" | "count";
  target: number;
  direction: Direction; // "ge" means higher is better; "le" means lower is better
  window: string;
}

export const EXECUTION_SLOS: SloTarget[] = [
  { key: "availability",       label: "Availability",         unit: "%",  target: 99.9,  direction: "ge", window: "30d" },
  { key: "create_latency_p95", label: "Create p95 latency",   unit: "ms", target: 400,   direction: "le", window: "30d" },
  { key: "dispatch_lag_p95",   label: "Dispatch lag p95",     unit: "s",  target: 5,     direction: "le", window: "30d" },
  { key: "queue_pending_30s",  label: "Pending > 30s",        unit: "count", target: 0,  direction: "le", window: "5m" },
  { key: "retry_rate",         label: "Retry rate",           unit: "%",  target: 5,     direction: "le", window: "24h" },
  { key: "dead_letter_rate",   label: "Dead-letter rate",     unit: "%",  target: 0.1,   direction: "le", window: "24h" },
  { key: "cache_hit_ratio",    label: "Cache hit ratio",      unit: "%",  target: 30,    direction: "ge", window: "24h" },
];

export function sloVerdict(t: SloTarget, value: number | null | undefined): "ok" | "warn" | "breach" | "unknown" {
  if (value == null || Number.isNaN(value)) return "unknown";
  if (t.direction === "ge") {
    if (value >= t.target) return "ok";
    if (value >= t.target * 0.95) return "warn";
    return "breach";
  }
  // "le" — lower is better
  if (value <= t.target) return "ok";
  if (value <= t.target * 1.2) return "warn";
  return "breach";
}
