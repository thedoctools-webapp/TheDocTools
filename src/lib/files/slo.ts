// File Platform Service Level Objectives.
// Targets are the North Star for the observability dashboard. See
// docs/architecture/20-file-platform.md for the rationale.
export interface FilePlatformSlo {
  op: "upload" | "download" | "delete";
  successRateTarget: number; // 0-1
  p95DurationMs: number;
  errorBudgetPct: number; // portion of failures we tolerate before paging
}

export const FILE_PLATFORM_SLOS: FilePlatformSlo[] = [
  { op: "upload", successRateTarget: 0.99, p95DurationMs: 8000, errorBudgetPct: 1 },
  { op: "download", successRateTarget: 0.995, p95DurationMs: 1500, errorBudgetPct: 0.5 },
  { op: "delete", successRateTarget: 0.995, p95DurationMs: 800, errorBudgetPct: 0.5 },
];

export function evaluateSlo(op: FilePlatformSlo["op"], successRate: number, p95: number) {
  const slo = FILE_PLATFORM_SLOS.find((s) => s.op === op);
  if (!slo) return { status: "unknown" as const, slo: null };
  const rateOk = successRate >= slo.successRateTarget;
  const latencyOk = p95 <= slo.p95DurationMs;
  const status: "healthy" | "degraded" | "breach" =
    rateOk && latencyOk ? "healthy" : rateOk || latencyOk ? "degraded" : "breach";
  return { status, slo };
}
