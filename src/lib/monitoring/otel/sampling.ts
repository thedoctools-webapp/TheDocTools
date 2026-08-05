// Sampling policy resolution.
// Head sampling keeps a deterministic fraction of ordinary traces; errors and
// slow operations get their own (usually 1.0) rates so we never drop the
// signals that matter. Tail sampling requires a collector and is documented as
// an external concern in docs/engineering/volume-17.

import type { Environment, Severity } from "./types";
import { SEVERITY_ORDER } from "./types";

export interface SamplingPolicy {
  service_slug: string | null;
  environment: Environment;
  head_sample_rate: number;
  error_sample_rate: number;
  slow_sample_rate: number;
  slow_threshold_ms: number;
  log_min_severity: Severity;
  metrics_enabled: boolean;
  traces_enabled: boolean;
  retention_days: number;
}

export const DEFAULT_POLICY: SamplingPolicy = {
  service_slug: null,
  environment: "production",
  head_sample_rate: 0.1,
  error_sample_rate: 1,
  slow_sample_rate: 1,
  slow_threshold_ms: 1000,
  log_min_severity: "INFO",
  metrics_enabled: true,
  traces_enabled: true,
  retention_days: 30,
};

/** Development gets full-fidelity telemetry; production is sampled. */
export function policyForEnvironment(env: Environment): SamplingPolicy {
  if (env === "production") return DEFAULT_POLICY;
  return {
    ...DEFAULT_POLICY,
    environment: env,
    head_sample_rate: 1,
    log_min_severity: "DEBUG",
  };
}

/** Deterministic 0..1 hash of a trace id so a trace is sampled consistently. */
export function traceHash(traceId: string): number {
  let h = 0;
  for (let i = 0; i < traceId.length; i += 1) {
    h = (h * 31 + traceId.charCodeAt(i)) >>> 0;
  }
  return (h % 100000) / 100000;
}

export interface SampleInput {
  traceId: string;
  isError?: boolean;
  durationMs?: number;
}

export interface SampleDecision {
  sampled: boolean;
  reason: "error" | "slow" | "head" | "dropped" | "disabled";
}

export function decideSampling(policy: SamplingPolicy, input: SampleInput): SampleDecision {
  if (!policy.traces_enabled) return { sampled: false, reason: "disabled" };
  const h = traceHash(input.traceId);
  if (input.isError) {
    return h < policy.error_sample_rate
      ? { sampled: true, reason: "error" }
      : { sampled: false, reason: "dropped" };
  }
  if (typeof input.durationMs === "number" && input.durationMs >= policy.slow_threshold_ms) {
    return h < policy.slow_sample_rate
      ? { sampled: true, reason: "slow" }
      : { sampled: false, reason: "dropped" };
  }
  return h < policy.head_sample_rate
    ? { sampled: true, reason: "head" }
    : { sampled: false, reason: "dropped" };
}

export function shouldLog(policy: SamplingPolicy, severity: Severity): boolean {
  return SEVERITY_ORDER[severity] >= SEVERITY_ORDER[policy.log_min_severity];
}
