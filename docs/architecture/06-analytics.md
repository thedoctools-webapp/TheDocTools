# 6. Analytics

## 1. Purpose & scope
Ingest product events and page views, roll up to daily aggregates, expose dashboards to admins and (scoped) to workspace owners. Feed feature-flag decisions and billing usage.

## 2. Non-goals
- Marketing attribution (delegate to PostHog / GA on marketing pages).
- Real-time streaming beyond 60s freshness.

## 3. Domain model
```
events(name, user_id?, workspace_id?, properties jsonb, created_at)
page_views(session_id, user_id?, path, referrer, ua, created_at)
        ↓ rollup_events_daily / rollup_page_views_daily
events_daily(name, day, count)
page_views_daily(path, day, views, unique_sessions)
```
Invariants:
- Event names snake_case, versioned via `properties.$schema`.
- Raw tables partitioned by day; retained 30 days. Aggregates retained 3 years.

## 4. Data model
- `events(id bigserial, name text, user_id, workspace_id, properties jsonb, created_at timestamptz default now())`. Partition by `RANGE (created_at)` monthly.
- `page_views` similar.
- Aggregates as existing `events_daily`, `page_views_daily`.
Indexes: `(name, created_at desc)`, `(workspace_id, created_at desc)`, GIN on `properties`.

## 5. RLS & authorization
- Ingest: `INSERT` allowed to `anon` and `authenticated` with strict `WITH CHECK`: `name` in allow-list (or matches regex), `created_at = now()` (server clock), `octet_length(properties::text) < 8192`.
- Aggregates: `SELECT` for `analytics.read` permission or workspace owner scoped by `workspace_id`.

## 6. API surface
Client: `track(name, props)` helper batches to `POST /analytics/ingest` (edge fn) with `sendBeacon` fallback. Server does schema validation (Zod), enriches with IP-hash + UA class, inserts.
Server: no PostgREST direct writes from client for events (avoids trust-boundary bypass).

## 7. State & caching
Dashboards use React Query with 60s stale. Charts render with Recharts; data fetched from `*_daily` tables + a `today` bucket computed on demand.

## 8. UX surfaces
- `/admin/analytics` — global overview.
- `/settings/workspace/analytics` — scoped to workspace.
- Feature-level widgets (tool page views, API call volume).

## 9. Background jobs
- `rollup_events_daily(target_day)` — pg_cron hourly (idempotent upsert) for today; 03:15 UTC finalize yesterday.
- `rollup_page_views_daily` same cadence.
- Monthly partition creator + retention drop (`events` older than 30 days).

## 10. Observability
Meta-metrics:
- `analytics.ingest.rate`, `.rejected{reason}`.
- Rollup job duration and lag (max age of unrolled event).
- Alert: rollup lag > 90 min or ingest rejection > 5%.

## 11. Security & privacy
- No PII in `properties` — enforced via CI schema check.
- IP hashed with rotating daily salt.
- Do-not-track header honored (skip ingest).
- Workspace owner sees only their workspace's aggregates.

## 12. Performance & scale targets
- 5k events/sec sustained ingest (batched inserts, 500-row COPY).
- Dashboard queries p95 < 500 ms on 100M-row raw / 5M-row aggregate.

## 13. Failure modes
| Failure | Mitigation |
|---|---|
| Ingest spike | ingest fn returns 202 with client-side backoff; overflow to per-user rate limit |
| Rollup skipped | idempotent; next run backfills |
| Partition missing | creator job runs 7 days ahead; alert if window < 3 days |

## 14. Testing
- Property-based tests for the ingest schema validator.
- Rollup correctness: seed events, run rollup, assert counts.

## 15. Rollout & migration
Partitioning + retention added ahead of first 10M events. Backfill script converts existing non-partitioned rows.

## 16. Cost model
Postgres storage dominates. 5k evt/s × 200B × 30d ≈ 2.6 TB raw ⇒ trigger move to ClickHouse or Timescale hypertable when > 500 GB.

## 17. Open questions
- Move raw events to ClickHouse when > 500 GB? Trigger set; procurement pending.
- Session stitching across devices? Deferred.
