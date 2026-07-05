# 17. Observability

## 1. Purpose & scope
Unified telemetry — metrics, logs, traces, errors, product analytics — with defined SLOs, on-call routing, and cost controls.

## 2. Non-goals
- Business intelligence dashboards (module 6 covers product analytics).
- Full APM for third-party services (rely on their status pages).

## 3. Domain model
Signals:
- **Metrics** — counters/histograms/gauges (Grafana Cloud OR Prometheus-compatible).
- **Logs** — structured JSON via `src/lib/logger.ts` + edge function `console.*` shipped to log aggregator.
- **Traces** — OpenTelemetry from edge functions and (sampled) client actions.
- **Errors** — Sentry (frontend) + `error_reports` table (server-side fallback already wired).
- **Product analytics** — PostHog OR self-hosted (module 6).

## 4. Data model (app-owned)
- `error_reports(id, fingerprint, service, message, stack, metadata jsonb, user_id?, url, ua, created_at, resolved bool, ...)`.
- `service_logs(id, level, service, message, meta jsonb, created_at)` for critical audit-log-adjacent server logs.

Indexes: `error_reports(fingerprint, created_at desc)`, `error_reports(created_at desc) WHERE resolved IS NOT TRUE`.

## 5. RLS & authorization
- `error_reports`: INSERT anon under strict `WITH CHECK` (already implemented — `service='web'`, size caps); SELECT `obs.read`.
- `service_logs`: SELECT admin only.

## 6. API surface
- Client logger `ship({message, stack, meta})` → INSERT `error_reports`. Global handlers on `window.error` and `unhandledrejection`.
- Server logger wraps `console.log/warn/error` to emit structured lines with `trace_id`, `user_id`, `route`.
- OpenTelemetry SDK in edge functions with OTLP exporter to collector.

## 7. State & caching
None — signals are write-mostly. Dashboards read from Grafana / PostHog.

## 8. UX surfaces
- `/admin/observability` — error triage list, fingerprint grouping, mark resolved.
- Embedded Grafana panels via `iframe` with anonymous read tokens for internal ops (behind admin auth).

## 9. Background jobs
- Hourly error rollup: group `error_reports` by fingerprint → `error_report_stats(fingerprint, count, first_seen, last_seen)`.
- Nightly cleanup: resolved errors older than 30 days pruned; unresolved kept 90 days.
- Weekly SLO burn report emailed to on-call.

## 10. Observability (self-referential)
- Meta-metric: percentage of requests with a `trace_id`.
- Alert: log ingestion pipeline dropped > 1% in 5 min.

## 11. Security & privacy
- Scrub PII from logs (email → hash, password → `[REDACTED]`) via logger middleware.
- Sampling: 100% errors, 10% traces, 1% info logs.
- No user tokens in traces (strip `Authorization`).

## 12. Performance & scale
- Logger overhead < 1 ms per event.
- Client sampling to keep < 5 KB/session network overhead.

## 13. Failure modes
| Failure | Mitigation |
|---|---|
| Log pipeline outage | in-memory ring buffer with local drop counter; alert on drop |
| Sentry outage | fallback to `error_reports` table (already implemented) |
| Alert fatigue | SLO-based alerting with error budget, not every spike |

## 14. Testing
- Fault injection: throw in a route, verify Sentry event + error_reports row.
- Redaction unit tests.

## 15. Rollout & migration
Client logger + `error_reports` GA. Add Sentry SDK when budget approved. OpenTelemetry rollout: edge functions first, then client.

## 16. Cost model
- Sentry Team ~$26/mo baseline.
- Grafana Cloud free tier likely sufficient at current scale; upgrade at 10k series.
- Log retention: 30 days hot, archive to Storage.

## 17. SLOs (initial)
| Surface | SLI | SLO |
|---|---|---|
| Web app | p95 route render | < 1500 ms |
| Public API | availability | 99.9% monthly |
| Public API | p95 latency | < 500 ms |
| Webhook delivery | success within 24h | 99.5% |
| AI chat | first byte | < 800 ms p95 |

Error budgets tracked weekly; two consecutive burns > 2× rate → freeze feature deploys.

## 18. Open questions
- OpenTelemetry backend (Honeycomb vs Grafana Tempo) — pending PoC.
- Frontend Real User Monitoring (RUM) beyond errors — pending PostHog decision.
