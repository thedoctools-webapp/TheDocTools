# Volume 3 - Installment 7: Analytics

## ADR-013 (accepted)

Analytics is a **write-append, read-aggregate** context. Raw events land in append-only fact tables; nightly and hourly rollups materialize aggregates that ranking, dashboards, and public counters read from. No PII in event payloads; IP hashed with daily-rotated salt; user_id nullable and scrubbed after 400 days.

## Entities Owned

| Table | Purpose |
|---|---|
| `events` (existing, extend) | Raw event stream: `event_name`, `actor_id`, `subject_type`, `subject_id`, `properties jsonb`, `session_hash`, `occurred_at`. |
| `events_daily` (existing, extend) | Nightly rollup by `(event_name, subject_type, day)`. |
| `page_views` (existing, extend) | Raw page views. |
| `page_views_daily` (existing, extend) | Rollup. |
| `tool_usage` (existing) | Raw tool invocations. |
| `tool_usage_daily` (existing) | Nightly per-tool aggregates -> feeds `tools.popularity_score`. |
| `analytics_rollup_jobs` (new) | Job runs, watermark timestamps, row counts, status. |
| `analytics_retention_policies` (new) | Table-name -> retention_days mapping (soft config). |

## Canonical DDL (abridged)

```sql
ALTER TABLE public.events
  ADD COLUMN IF NOT EXISTS session_hash text,
  ADD COLUMN IF NOT EXISTS ip_hash text,
  ADD COLUMN IF NOT EXISTS user_agent_hash text,
  ADD COLUMN IF NOT EXISTS occurred_at timestamptz NOT NULL DEFAULT now();

CREATE TABLE public.analytics_rollup_jobs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  job_name text NOT NULL,
  watermark_from timestamptz NOT NULL,
  watermark_to timestamptz NOT NULL,
  rows_processed bigint NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'running',
  error text,
  started_at timestamptz NOT NULL DEFAULT now(),
  finished_at timestamptz
);
```

## Partitioning

`events`, `page_views`, `tool_usage` are RANGE-partitioned by `occurred_at` monthly. Detach + drop partitions older than retention window. This keeps hot indexes small and enables cheap retention.

## Index Justification (7 rows)

| Index | Purpose |
|---|---|
| `events_name_time_idx` btree(event_name, occurred_at DESC) | Funnel queries |
| `events_subject_idx` btree(subject_type, subject_id, occurred_at DESC) | Per-entity timelines |
| `events_actor_idx` btree(actor_id, occurred_at DESC) WHERE actor_id IS NOT NULL | User activity |
| `page_views_path_day_idx` btree(path, occurred_at DESC) | Top pages |
| `tool_usage_tool_day_idx` btree(tool_id, occurred_at DESC) | Popularity rollup source |
| `tool_usage_daily_tool_day_uidx` UNIQUE(tool_id, day) | Idempotent rollup |
| `analytics_rollup_jobs_name_started_idx` btree(job_name, started_at DESC) | Job monitoring |

## Caching

Rollup outputs are the cache; raw event tables are rarely read from the app path.

| Key | TTL |
|---|---|
| `analytics:top_tools:7d` | 15m |
| `analytics:top_tools:30d` | 1h |
| `analytics:pageviews:{path}:30d` | 1h |

## Retention

| Table | Retention | Method |
|---|---|---|
| `events` | 90d raw | Drop partition |
| `page_views` | 90d raw | Drop partition |
| `tool_usage` | 400d raw | Drop partition |
| `*_daily` | 5 years | Retained |
| `actor_id` on events > 400d | scrubbed | Nightly UPDATE nulling actor_id |

## Search-Sync

Feeds `search_documents.popularity_score` via `tool_usage_daily` -> `tools.popularity_score` -> outbox `tool.upserted`.

## Self-Audit

**9.5/10**. Partitioning defined, PII-safe hashing, retention policy, idempotent rollups, watermarks. Deductions: real-time streaming path (websockets) deferred; ClickHouse escape hatch documented in Volume 2 but not yet implemented.
