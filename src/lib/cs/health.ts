/**
 * Phase 11 | Customer health engine.
 *
 * Scoring is entirely model-driven: weights, sources and direction come from a
 * `cs_health_models` row. Nothing about the formula is hardcoded here | this
 * module only normalises raw signals and applies the configured weights.
 */
import type { HealthModel, HealthScore, HealthStatus, RiskLevel } from "./types";

/** Raw signal values, already aggregated by the caller (0..1 normalised, or raw with `max`). */
export interface RawSignal {
  key: string;
  /** Normalised 0..1 value. */
  value: number;
}

export interface HealthComputation {
  score: number;
  status: HealthStatus;
  risk_level: RiskLevel;
  trend: "up" | "down" | "flat";
  signal_breakdown: Record<string, number>;
  missing_signals: string[];
}

export function normalise(value: number, max: number): number {
  if (max <= 0) return 0;
  return Math.min(1, Math.max(0, value / max));
}

export function statusFor(score: number, thresholds: HealthModel["thresholds"]): HealthStatus {
  if (score >= thresholds.healthy) return "healthy";
  if (score >= thresholds.stable) return "stable";
  if (score >= thresholds.at_risk) return "at_risk";
  return "critical";
}

export function riskFor(status: HealthStatus, trend: "up" | "down" | "flat"): RiskLevel {
  if (status === "critical") return "critical";
  if (status === "at_risk") return trend === "down" ? "critical" : "high";
  if (status === "stable") return trend === "down" ? "medium" : "low";
  return "low";
}

export function computeHealth(
  model: HealthModel,
  signals: RawSignal[],
  previousScore?: number | null,
): HealthComputation {
  const byKey = new Map(signals.map((s) => [s.key, s.value]));
  const breakdown: Record<string, number> = {};
  const missing: string[] = [];
  let weighted = 0;
  let totalWeight = 0;

  for (const def of model.signals) {
    const raw = byKey.get(def.key);
    if (raw === undefined) {
      missing.push(def.key);
      continue;
    }
    const oriented = def.direction === "negative" ? 1 - Math.min(1, Math.max(0, raw)) : Math.min(1, Math.max(0, raw));
    const contribution = oriented * def.weight;
    breakdown[def.key] = Math.round(contribution * 100) / 100;
    weighted += contribution;
    totalWeight += def.weight;
  }

  const score = totalWeight > 0 ? Math.round((weighted / totalWeight) * 10000) / 100 : 0;
  const delta = previousScore == null ? 0 : score - previousScore;
  const trend: "up" | "down" | "flat" = delta > 2 ? "up" : delta < -2 ? "down" : "flat";
  const status = statusFor(score, model.thresholds);

  return {
    score,
    status,
    risk_level: riskFor(status, trend),
    trend,
    signal_breakdown: breakdown,
    missing_signals: missing,
  };
}

export function healthColor(status: HealthStatus): string {
  return status === "healthy"
    ? "text-emerald-500"
    : status === "stable"
      ? "text-sky-500"
      : status === "at_risk"
        ? "text-amber-500"
        : "text-destructive";
}

/** NPS from a set of classified responses. */
export function npsFrom(responses: { classification: string }[]): number | null {
  if (responses.length === 0) return null;
  const promoters = responses.filter((r) => r.classification === "promoter").length;
  const detractors = responses.filter((r) => r.classification === "detractor").length;
  return Math.round(((promoters - detractors) / responses.length) * 1000) / 10;
}

/** Average CSAT as a percentage of the 5-point maximum. */
export function csatPercent(responses: { score: number }[]): number | null {
  if (responses.length === 0) return null;
  const avg = responses.reduce((s, r) => s + r.score, 0) / responses.length;
  return Math.round((avg / 5) * 1000) / 10;
}

export function summariseHealth(scores: HealthScore[]) {
  const by = (s: HealthStatus) => scores.filter((x) => x.status === s).length;
  return {
    total: scores.length,
    healthy: by("healthy"),
    stable: by("stable"),
    at_risk: by("at_risk"),
    critical: by("critical"),
    average: scores.length
      ? Math.round((scores.reduce((s, x) => s + Number(x.score), 0) / scores.length) * 100) / 100
      : null,
  };
}
