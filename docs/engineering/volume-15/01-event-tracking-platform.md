# Enterprise Event Tracking Platform

Phase 6 | Master Prompt 15 | Status: implemented (v1)

The authoritative behavioural and business measurement layer for TheDocTools. Every
analytics-producing action flows through this platform. Modules must not implement their
own tracking transport.

## 1. Architecture

```text
Client / Server / Edge
  -> Event SDK              src/lib/tracking (browser) | supabase/functions/_shared/tracking.ts (server)
  -> Event Gateway          supabase/functions/track-ingest
       1 authentication     bearer token -> user attribution; anon key required
       2 validation         registry lookup + JSON Schema subset + tenant/org uuid + version guard
       3 redaction          sensitive key + email scrubbing, string truncation
       4 enrichment         device/browser/os, country, daily-salted IP hash, received_at
       5 deduplication      dedup_key = sha256(name:event_id:idempotency_key), UNIQUE
       6 storage            track_events (append only)
       7 sessionization     track_sessions upsert, 30 min inactivity timeout
       8 identity           track_identities anonymous -> user graph
       9 goals              track_goals evaluation -> track_conversions
      10 dead letter        track_event_dlq for anything rejected
  -> Analytics / Experiments / BI consumers (read only)
```

Rejected events are never dropped silently: they land in `track_event_dlq` with the
validation errors and a redacted payload, available for replay.

## 2. Event envelope (immutable)

| Field | Notes |
|---|---|
| `event_id` | Client generated, dedup input |
| `name` | `domain.action`, snake_case segments, registry enforced |
| `event_type` | Resolved from registry, not trusted from client |
| `schema_version` | Resolved from registry; a client ahead of registry is rejected |
| `tenant_id` / `org_id` | uuid validated, tenant scoping |
| `user_id` | Server derived from the bearer token only |
| `anonymous_id` | Pseudonymous, localStorage |
| `session_id` | 30 min rolling inactivity window |
| `request_id` / `trace_id` | Correlated with `src/lib/correlation.ts` |
| `source` / `platform` / `sdk_version` | web, server, api / browser, edge |
| `properties` | Redacted, GIN indexed |
| `context` | Device, browser, os, country, ip_hash, locale, viewport |
| `metadata` | Gateway provenance |
| `sequence_number` | Per-session client ordering hint |
| `occurred_at` / `received_at` | Event time vs ingestion time |

Rows in `track_events` are append only. Corrections are issued as new compensating
events; historical rows are never mutated.

## 3. Registries

- `track_event_defs` | name, version, category, type, JSON schema, owner, source,
  required/optional properties, data classification, retention days,
  status `draft | active | deprecated | archived`. Only registered non-archived events are
  accepted, which is the guard against event proliferation.
- `track_property_defs` | shared property dictionary with types, enum values, ownership,
  PII flag and deprecation date.
- `track_metric_defs` | metric key, aggregation (`count`, `sum`, `avg`, `median`,
  `percentile`, `unique_users`, `unique_orgs`, `conversion_rate`, `ratio`, `derived`),
  source/numerator/denominator events, dimensions, formula, owner, version, status,
  retention. One KPI, one definition.

The TypeScript mirror lives in `src/lib/tracking/registry.ts` so callers cannot emit an
unregistered name by accident.

## 4. Sessions and identity

Sessions are derived server side from event flow. `track_close_stale_sessions(30)` runs
every 5 minutes to close idle sessions and compute duration. Identity links are recorded
in `track_identities` (anonymous id -> user id, with `method` and `merged_from`), giving an
auditable identity graph. Collisions are prevented by the `(anonymous_id, user_id)` unique
constraint and by never accepting a client supplied `user_id`.

## 5. Goals, conversions, attribution

Goals declare a trigger event, property conditions, conversion window, optional value
property and currency. The gateway evaluates goals synchronously on ingest and writes
`track_conversions` with `first_touch` and `last_touch` campaign snapshots plus the
experiment key and variant when present. Multi-touch attribution is computed downstream
from the ordered event stream. Conversions are deduplicated on `(goal_id, event_row_id)`.

## 6. Experimentation and statistics

Assignment stays in the existing deterministic bucketing SDK (`experiments`,
`experiment_assignments`); exposure is measured here through `experiment.exposure`.
`track_experiment_stats(experiment_key)` returns exposures, conversions, conversion rate,
lift versus control, pooled standard error, z score and a significance flag. Significance is
only reported when both the variant and control have at least 100 exposures, so an
experiment cannot be declared a winner on thin data.

## 7. Ordering guarantees

- Per session, `sequence_number` plus `occurred_at` gives a total client order.
- Across sources, only `received_at` is monotonic. Consumers must treat `occurred_at` as
  the business timestamp and tolerate late arrivals.
- Late events are accepted without limit and land in the correct `occurred_at` bucket;
  aggregations are recomputable because raw events are retained.
- Reprocessing is a replay of `track_events` (and `track_event_dlq`) through the
  aggregation jobs. Deduplication makes replay idempotent.

## 8. Storage and retention

`track_events` is indexed on `(name, occurred_at)`, `(tenant_id, occurred_at)`,
`(user_id, occurred_at)`, `(session_id, occurred_at)` and GIN on `properties`. Retention is
per event definition: `track_apply_retention()` runs nightly at 03:20 UTC and deletes raw
events past their definition's `retention_days`, plus dead-letter rows older than 30 days.
Aggregates keep 5 years. When raw volume approaches the Postgres comfort zone, the
documented escape hatch is a partitioned migration followed by export to a warehouse; the
envelope is already warehouse shaped.

## 9. Privacy

- Consent gated: the browser SDK emits nothing unless telemetry consent is granted.
- `DNT: 1` is honoured at the gateway and the batch is discarded.
- Sensitive keys (password, token, secret, api key, card, cvv, ssn, file content, private
  key) are replaced with `[redacted]`; emails inside strings are scrubbed.
- IP addresses are never stored, only a daily-salted SHA-256 hash.
- Data classification and retention are declared per event; deletion and export requests
  are satisfied through the existing DSR pipeline against `user_id` and `anonymous_id`.

## 10. Security and multi-tenancy

Ingestion requires the publishable key; `user_id` comes only from a verified bearer token,
so identity cannot be spoofed. Batches are capped at 200 events and payload strings at
2 KB. Replay is neutralised by the dedup unique index. Reads are locked down by RLS:
registries and metric definitions are readable, while events, sessions, identities,
conversions and the dead-letter table are admin only. Users can read their own sessions
and identity links. There is no client path that can read another tenant's events.

## 11. Background jobs

| Job | Cadence | Purpose |
|---|---|---|
| `track-close-stale-sessions` | every 5 min | close idle sessions, compute duration |
| `track-apply-retention` | 03:20 UTC daily | per-definition raw retention, DLQ cleanup |
| gateway inline | per request | sessionization, identity, goal and conversion evaluation |

## 12. Monitoring

Surfaced at `/admin/event-tracking`: active event definitions, recent rejection rate, data
freshness (ingest lag), live event stream, sessions, goals, metrics and the dead-letter
queue. Alert thresholds: rejection rate above 5%, ingest lag above 15 minutes, dead-letter
growth above 100 rows per hour, or zero events for a 30 minute window on a normally busy
event.

## 13. SDK usage

```ts
import { track, page, identify, exposure, goal, TRACK_EVENTS, installTracking } from "@/lib/tracking";

installTracking();                                   // once at bootstrap
page();                                              // page.viewed
track(TRACK_EVENTS.tool_run_succeeded, { tool_slug: "pdf-merge", duration_ms: 812 });
identify(user.id, session.access_token);             // anonymous -> user merge
exposure("pricing_layout_v2", "treatment");
goal("newsletter");
```

```ts
// edge function
import { trackServerEvent } from "../_shared/tracking.ts";
await trackServerEvent({ name: "billing.subscription_created", properties: { plan_key, amount, currency } });
```

## 14. Naming conventions

- Events: `domain.action`, past tense action, snake_case segments, enforced by a
  database check constraint.
- Properties: snake_case nouns, units in the name (`duration_ms`, `file_bytes`).
- Never encode identifiers or free text into event names; they belong in properties.

## 15. ADRs

- **ADR-EVT-1** | Registry-gated ingestion. Unregistered events are rejected to the DLQ.
  Trade-off: a schema change is needed before shipping a new event; benefit: no schema drift
  and no runaway cardinality.
- **ADR-EVT-2** | Server-derived identity and event type. Clients cannot set `user_id` or
  `event_type`. Trade-off: a token round trip; benefit: attribution cannot be forged.
- **ADR-EVT-3** | Postgres as the event store with a warehouse-shaped envelope. Trade-off:
  ceiling well below billions of rows per table without partitioning; benefit: one system,
  transactional goal evaluation, zero extra infrastructure. Escape hatch documented above.
- **ADR-EVT-4** | Synchronous goal and session evaluation in the gateway. Trade-off: added
  ingest latency; benefit: no queue lag on conversion data. Revisit if p95 ingest exceeds
  500 ms, at which point the work moves to the existing outbox workers.

## 16. Risks

| Risk | Mitigation |
|---|---|
| Raw event growth | per-definition retention, nightly cleanup, partition/warehouse path documented |
| Ingest latency from inline processing | batch size cap, monitored p95, outbox fallback path |
| Registry becomes a bottleneck for teams | `draft` status allows definitions to be prepared ahead of release |
| Consent misconfiguration silences data | freshness alert catches a zero-event window |
| Duplicate counting on retries | unique dedup key on both events and conversions |

## 17. Production readiness

Implemented: registry, property registry, schema validation, DLQ, envelope, dedup,
sessions, identity graph, goals, conversions, metric registry, experiment statistics,
retention jobs, privacy redaction, RLS isolation, admin monitoring console, browser and
server SDKs. Deferred by design: table partitioning, warehouse export, native mobile SDK,
Bayesian analysis (the frequentist output is already exposed).
