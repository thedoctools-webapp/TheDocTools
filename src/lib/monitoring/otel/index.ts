// Public entry point for the OTel-compliant telemetry SDK.
//
// Usage:
//   import { telemetry } from "@/lib/monitoring/otel";
//   telemetry.info("tool.opened", { metadata: { slug } });
//   await telemetry.withSpan("pdf.merge", async () => { ... });
//
// Signals are batched, redacted, sampled, and shipped to `monitoring-ingest`.

export * from "./types";
export * from "./sampling";
export { redact, redactHeaders, redactString, redactUrl, REDACTED } from "./redact";

import {
  adoptTraceparent,
  configureTelemetry,
  counter,
  debug,
  emitEvent,
  error,
  fatal,
  flush,
  gauge,
  getContext,
  getEnvironment,
  getSamplingPolicy,
  histogram,
  info,
  installFlushHooks,
  loadSamplingPolicy,
  log,
  outboundHeaders,
  setContext,
  setSamplingPolicy,
  startSpan,
  warn,
  withSpan,
} from "./telemetry";

export type { LogOptions, MetricOptions, SpanHandle } from "./telemetry";

export {
  adoptTraceparent,
  configureTelemetry,
  counter,
  debug,
  emitEvent,
  error,
  fatal,
  flush,
  gauge,
  getContext,
  getEnvironment,
  getSamplingPolicy,
  histogram,
  info,
  installFlushHooks,
  loadSamplingPolicy,
  log,
  outboundHeaders,
  setContext,
  setSamplingPolicy,
  startSpan,
  warn,
  withSpan,
};

export const telemetry = {
  configure: configureTelemetry,
  loadPolicy: loadSamplingPolicy,
  setPolicy: setSamplingPolicy,
  getPolicy: getSamplingPolicy,
  environment: getEnvironment,
  context: getContext,
  setContext,
  adoptTraceparent,
  outboundHeaders,
  log,
  debug,
  info,
  warn,
  error,
  fatal,
  counter,
  gauge,
  histogram,
  startSpan,
  withSpan,
  emitEvent,
  flush,
  installFlushHooks,
};
