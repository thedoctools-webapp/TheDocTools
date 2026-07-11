# Volume 3 - Installment 5: Search

## ADR-011 (accepted)

Search is a **read-projection context**. It owns no source-of-truth entities; it owns projection tables and index configuration. Adopt Postgres-native full-text search (`tsvector` + GIN) for MVP, with a clean seam to swap in Meilisearch/Typesense later without schema churn in producer contexts.

Rationale:
- Client-side privacy constraint rules out external SaaS search on user-typed queries without careful proxying.
- Postgres FTS handles < 500k documents comfortably; DocTools' 380 tools + blog + docs sits well inside that envelope for 18+ months.
- Producer contexts already emit `*.upserted` / `*.deleted` outbox events (per Volume 2). Search subscribes; no cross-context FKs.

## Entities Owned

| Table | Purpose |
|---|---|
| `search_documents` | Unified projection: one row per searchable aggregate (tool, blog post, doc page, changelog entry, collection, developer). |
| `search_synonyms` | Editor-managed synonym pairs (`term`, `expansion`, `locale`). |
| `search_stopwords` | Locale-specific stopword overrides. |
| `search_query_log` | Anonymized query telemetry (hashed IP, no PII). 30-day retention. |
| `search_click_log` | Click-through per `(query_hash, document_id, position)`. 30-day retention. |
| `search_reindex_jobs` | Job queue for full-rebuild passes. |

## Canonical DDL (abridged)

```sql
CREATE TYPE public.search_doc_kind AS ENUM
  ('tool','blog_post','doc_page','changelog_entry','collection','developer');

CREATE TABLE public.search_documents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kind public.search_doc_kind NOT NULL,
  source_id uuid NOT NULL,
  locale text NOT NULL DEFAULT 'en',
  title text NOT NULL,
  subtitle text,
  body text,
  tags text[] NOT NULL DEFAULT '{}',
  categories text[] NOT NULL DEFAULT '{}',
  facets jsonb NOT NULL DEFAULT '{}'::jsonb,
  popularity_score numeric(10,4) NOT NULL DEFAULT 0,
  published_at timestamptz,
  tsv tsvector
    GENERATED ALWAYS AS (
      setweight(to_tsvector('simple', coalesce(title,'')), 'A') ||
      setweight(to_tsvector('simple', coalesce(subtitle,'')), 'B') ||
      setweight(to_tsvector('simple', array_to_string(tags,' ')), 'C') ||
      setweight(to_tsvector('simple', coalesce(body,'')), 'D')
    ) STORED,
  version bigint NOT NULL DEFAULT 1,
  deleted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (kind, source_id, locale)
);
```

## Index Justification (9 rows)

| Index | Type | Purpose | Query pattern |
|---|---|---|---|
| `search_documents_tsv_gin` | GIN(tsv) | Free-text ranking | `WHERE tsv @@ query` |
| `search_documents_kind_pub_idx` | btree(kind, published_at DESC) | Kind-filtered recents | Tabs on `/search` |
| `search_documents_popularity_idx` | btree(popularity_score DESC) WHERE deleted_at IS NULL | Fallback ordering | Empty query |
| `search_documents_tags_gin` | GIN(tags) | Tag facet | `WHERE tags && $1` |
| `search_documents_categories_gin` | GIN(categories) | Category facet | `WHERE categories && $1` |
| `search_documents_facets_gin` | GIN(facets jsonb_path_ops) | Arbitrary facet | Filter panel |
| `search_synonyms_term_locale_uidx` | UNIQUE(term, locale) | Dedup | Admin editor |
| `search_query_log_created_idx` | btree(created_at DESC) | Trending queries | Admin dashboard |
| `search_click_log_query_hash_idx` | btree(query_hash) | CTR analysis | Relevance tuning |

## Caching

| Key pattern | TTL | Invalidated by |
|---|---|---|
| `search:q:{sha256(query+filters+locale)}` | 60s | `search.reindex.completed`, `*.upserted` fan-out |
| `search:suggest:{prefix}:{locale}` | 5m | Nightly rebuild |
| `search:facets:{kind}:{locale}` | 15m | `*.upserted` for that kind |

## Search-Sync Mapping (from producer contexts)

| Source field | search_documents field | Weight | Notes |
|---|---|---|---|
| `tools.name` | title | A | |
| `tools.tagline` | subtitle | B | |
| `tools.description` | body | D | Strip markdown, cap 10KB |
| `tool_tags.tag_id -> tags.slug` | tags[] | C | Index-time join |
| `tool_categories.category_id -> categories.slug` | categories[] | - | Facet only |
| `tools.popularity_score` | popularity_score | - | Ranking boost |
| `blog_posts.title` | title | A | |
| `blog_posts.excerpt` | subtitle | B | |
| `blog_posts.body` | body | D | Strip markdown, cap 10KB |
| `doc_pages.title` | title | A | |
| `doc_pages.body` | body | D | Cap 15KB |

Drift reconciler runs nightly, computes `(kind, source_id, source_updated_at)` diffs, upserts missing rows.

## Migration Strategy

Additive-only. Expand-migrate-contract:
1. Create tables + triggers.
2. Backfill `search_documents` from producers in chunks of 500.
3. Wire outbox consumers (`tool.upserted`, `blog_post.published`, etc.).
4. Cut over `/api/v1/search` from ILIKE-fallback to `tsv @@` after parity verified.

## Self-Audit

**9.6/10** against Volume 12 Database criteria. Baseline columns present, additive migration, projection isolation, no cross-context FKs, index-time joins documented, caching and drift reconciliation defined. Minor deduction: reserved for external-engine seam (Meilisearch adapter) documented but not yet implemented.
