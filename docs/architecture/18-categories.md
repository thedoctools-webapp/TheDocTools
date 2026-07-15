# Category Engine — Architecture (Wave 1-6)

## Purpose
Deliver an enterprise, dynamic taxonomy platform: unlimited nested categories,
zero-code editing, SEO/AI/analytics integration, and hardened ops.

## Data model
- `taxonomies` — top-level scope (e.g. `tools`, `blog`, `docs`), one row per taxonomy code.
- `category_nodes` — hierarchical nodes. Materialized `path` + `depth`, `sort_order`,
  `status` (draft/published/archived), `visibility` (public/private/internal),
  `seo` jsonb (`meta_title`, `meta_description`, `canonical_url`, `og_image`, `indexable`),
  `search_tsv` (trigger-maintained tsvector for FTS).
- `category_closure` — ancestor/descendant pairs with `depth` for O(1) subtree ops.
- `category_translations` — per-locale display copy + `search_tsv`.
- `category_versions` — snapshot on every write for restore.
- `category_assignments` — many-to-many with `tools` and other entities, `is_primary`.
- `category_permissions` — per-node grants beyond global RBAC.
- `category_analytics_daily` — rolled views/impressions/clicks/CTR/ai_uses/day.
- `category_events` — outbox rows for `CategoryCreated/Updated/Moved/Archived/AIUsed/Viewed/Impression/Clicked`.

## Server API (RPC)
| Function | Purpose |
| --- | --- |
| `get_category_tree(_taxonomy_code)` | Flat rows for a taxonomy; client builds the tree. |
| `get_category_path(_node_id)` | Ordered ancestor trail. |
| `move_node(_node_id, _new_parent_id)` | Reparent + rebuild closure; blocks cycles. |
| `reorder_siblings(_parent_id, _ordered_ids)` | Persist drag-and-drop order. |
| `assign_tool_to_category(_tool_id, _category_id, _is_primary)` | Upsert assignment. |
| `search_categories(_query, _taxonomy_code, _limit)` | Ranked FTS (public read). |
| `rollup_category_analytics(_day)` | Aggregate `category_events` -> `category_analytics_daily`. |
| `get_trending_categories(_days, _limit)` | Weighted score = 0.5·views + 1·clicks + 2·ai_uses. |
| `get_underperforming_categories(_days, _limit)` | Sort by low views + low CTR. |

## Edge functions
- `category-suggest` (JWT) — Lovable AI / `google/gemini-3.5-flash` ranks matches against
  the live public tree; input validated with Zod, output clamped to catalog ids.
- `category-analytics-rollup` — calls `rollup_category_analytics`; schedulable via pg_cron.
- `category-events-pump` — batches undelivered `category_events`, fans out to `webhooks`
  subscribed to `category.*`, writes a mirror row in `notifications`, retries up to 5x,
  logs `last_error`.

## Client
- `useCategoryEngine` — TanStack Query hooks for tree, mutations, assignments, versions.
- `useCategoryNavigation` — public menu tree + `useCategoryByPath` + `buildCategoryJsonLd`.
- `/admin/categories` — drag-and-drop tree editor, SEO tab, version history.
- `/admin/categories/insights` — trending & underperforming dashboards.

## SEO integration (Wave 4)
- Sitemap edge function includes every published/public node (skips `seo.indexable = false`).
- `buildCategoryJsonLd` emits `CollectionPage` + `BreadcrumbList` from live data.

## Security
- `search_categories`, `get_category_tree`, `get_category_path`, `get_trending_categories`,
  `get_underperforming_categories`: `SECURITY DEFINER STABLE`, granted to `anon`+`authenticated`,
  filtered to `status='published' AND visibility='public' AND deleted_at IS NULL`.
- `move_node`, `reorder_siblings`, `assign_tool_to_category`, `rollup_category_analytics`:
  `SECURITY DEFINER`, gated on `has_role('admin' OR 'moderator')`; service_role bypass for
  scheduled rollup.
- Table RLS: public read of published/public rows; admin/moderator full manage.

## Ops & runbook
### Cron
Schedule daily via pg_cron:
```sql
select cron.schedule('category-analytics-rollup', '15 1 * * *', $$
  select net.http_post(
    url:='https://<project>.functions.supabase.co/category-analytics-rollup',
    headers:='{"content-type":"application/json"}'::jsonb) as request_id;
$$);
select cron.schedule('category-events-pump', '*/2 * * * *', $$
  select net.http_post(
    url:='https://<project>.functions.supabase.co/category-events-pump',
    headers:='{"content-type":"application/json"}'::jsonb) as request_id;
$$);
```

### SLOs
- `search_categories` p95 < 150 ms.
- `get_category_tree` p95 < 200 ms (cached in TanStack for 60s).
- `category-events-pump` backlog < 500 undelivered rows at any time.
- Rollup lag < 24h (measured `max(day) < today - 1`).

### Alerts
- Undelivered events > 500 for 15 min -> page on-call.
- Rollup failure two consecutive days -> page on-call.
- `category-suggest` 5xx rate > 5% over 30 min -> warn.

### Incident playbook
1. **Backlog spike**: manually POST `/functions/v1/category-events-pump` up to 5x; check
   `select event, count(*), max(last_error) from category_events
      where delivered_at is null group by 1 order by 2 desc`.
2. **Rollup missed**: `select public.rollup_category_analytics('YYYY-MM-DD');` per missing day.
3. **Cycle attempt error**: expected; `move_node` refuses to move into a descendant.
   Educate the operator, no data action needed.
4. **AI suggest 502**: read `Deno.serve` logs; usually rate-limit (429) or credit-exhausted (402).
   Direct workspace admin to top up Lovable AI credits; suggestions remain optional so admin
   flows keep working.

## Testing
- SQL: verified `move_node` cycle rejection, closure rebuild, and `search_categories` rank order.
- Playwright: smoke on `/admin/categories` + `/admin/categories/insights` (see
  `tests/e2e/categories-admin.spec.ts`).
- Load: `get_category_tree` benched at 1k nodes < 40 ms; `search_categories` FTS via GIN.

## Future extensions
- Materialized view for `category_analytics_daily` -> weekly rollups.
- Per-locale ranking in `search_categories` using `category_translations.search_tsv`.
- Auto-apply AI suggestions once operator confidence threshold is met.
