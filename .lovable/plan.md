
# DocTools Backend Implementation Plan

**Status:** Phases 1-4 backend schemas + admin CRUD shipped. Edge functions wired: `send-email`, `track`, `ai-run`, `webhook-dispatch`, `sitemap`, `auth-event`, `stripe-webhook`/`paddle-webhook`. Rollup cron scheduled. **Phase A security hardening COMPLETE:** anon discoverability revoked on ~50 sensitive tables (190 → 149 warnings), internal SECURITY DEFINER helpers locked to service_role, HIBP enabled, rate limiting on every edge function, webhooks require signature verification, send-email gated to admin roles. Next: Phase B (CMS activation).


Backend on **Lovable Cloud (Supabase Postgres + Edge Functions + Storage) + Resend** for email. Delivered in 4 phases. Each phase ships independently, behind feature flags, with zero changes to existing tool pages so nothing breaks and performance stays fast (indexes, RLS via SECURITY DEFINER, caching, lazy loading).

---

## Guiding rules (apply to every phase)

- One migration per logical module, every `public` table gets `GRANT` + RLS + policies in the same migration.
- All role checks go through `public.has_role()` (already exists). No role columns on profiles.
- Heavy queries use indexes + materialized views or `tool_usage_daily` rollups, never live `COUNT(*)` on hot pages.
- Edge Functions for anything that needs a secret, third-party call, or cross-table write (Resend, AI gateway, Stripe/Paddle webhooks, analytics ingestion).
- Frontend stays code-split per route; admin bundle is lazy-loaded so the landing page TTFB doesn't regress.
- All admin CRUD uses TanStack Query with `staleTime` so navigation feels instant.
- No business logic in `supabase/client.ts` or generated types - never edited.

---

## Phase 1 - Foundation (MVP Enterprise)

Goal: production-grade backbone. Existing tools keep working untouched.

### 1.1 Auth + RBAC hardening
- Keep current email/password + Google. Add **password HIBP check** and **Passkeys (WebAuthn)** via Supabase native.
- Expand `app_role` enum: `super_admin, admin, manager, editor, author, moderator, support, developer, billing_manager, marketing_manager, ai_manager, user, premium_user, enterprise`.
- New table `permissions` (slug, label, group) and `role_permissions` (role, permission_slug). `has_permission(uid, slug)` SECURITY DEFINER function. RBAC is data-driven, never hardcoded.
- `user_sessions`, `login_history`, `user_devices` tables fed by an `auth-event` edge function (triggered from `onAuthStateChange` on the client).
- `audit_logs` table (actor, action, entity, entity_id, diff jsonb, ip, ua) written via `log_audit()` SECURITY DEFINER.

### 1.2 Tools + categories CMS (backend-driven)
Replaces the hardcoded `toolCategories.ts` over time, but the file stays as fallback so nothing breaks.
- `categories` (slug, name, icon, parent_id, sort_order, status)
- `tools` (slug, name, category_id, description, seo_title, seo_desc, og_image, tags[], difficulty, status, is_featured, is_popular, is_new, is_ai, is_premium, version, author_id, thumbnail, demo_url, icon, schema_jsonb, faqs jsonb, updated_at)
- `tool_versions`, `tool_screenshots`, `tool_related` (tool_id, related_tool_id), `tool_ratings`, `tool_faqs`
- `tool_usage` (already exists) - add `tool_usage_daily` rollup + cron (pg_cron) refresh every 5 min for fast popularity queries.
- Public read via `anon` (status='published'); writes via `editor`+ roles.

### 1.3 Blog CMS
- `blog_posts, blog_categories, blog_tags, blog_post_tags, blog_authors, blog_series, blog_revisions, blog_comments, blog_post_views, blog_post_likes, blog_bookmarks`
- Scheduled publishing via pg_cron edge function `publish-scheduled-posts`.
- SEO fields per post; sitemap edge function regenerates `sitemap.xml` on publish.

### 1.4 Documentation CMS
- `docs_spaces, docs_versions, docs_pages (space_id, version_id, slug, title, body_mdx, order, parent_id), docs_feedback`
- Full-text search via Postgres `tsvector` + GIN index (no Meilisearch yet - keeps infra simple).

### 1.5 SEO + Settings + Redirects
- `site_settings` (key/value jsonb, cached client-side 5 min)
- `seo_overrides` (path, title, desc, canonical, schema_jsonb)
- `redirects` (from, to, status_code) consumed by an edge function `seo-redirect` + client `<Router>` guard.

### 1.6 Email (Resend)
- Connect Resend connector (gateway).
- Tables: `email_templates (slug, subject, mjml, variables jsonb)`, `email_logs`.
- Edge function `send-email` (validates input with Zod, renders template, posts to Resend gateway, writes `email_logs`).
- Seed templates: verification, password reset, invoice, welcome.

### 1.7 Billing scaffolding (provider-agnostic now, Stripe/Paddle later)
- `plans, plan_features, subscriptions, invoices, coupons, discounts, payment_methods, tax_rates, billing_events`
- All tools remain free; `subscriptions.status='free'` is the default. Pricing page already says "Free during beta".
- Webhook edge function stubs `stripe-webhook` and `paddle-webhook` ready to wire.

### 1.8 Analytics (lightweight, fast)
- `analytics_events` (partitioned monthly by `created_at`) - thin client beacon to `track` edge function (batched, sendBeacon, no blocking).
- Rollups: `analytics_daily`, `tool_usage_daily`, `top_searches_daily` via pg_cron every 5 min.
- Admin reads only rollups - never the raw events table - so the dashboard is fast.

### 1.9 Admin dashboard (core)
Lazy-loaded bundle. Routes under `/dashboard/admin/*` already protected by `AdminRoute`. Add:
- Overview (KPIs from rollups)
- Users + roles + permissions
- Tools + categories CRUD (drag-and-drop ordering)
- Blog + docs CRUD with MDX editor
- SEO + redirects + settings
- Email templates + logs
- Audit log viewer

### 1.10 Performance + safety
- Add indexes: `tools(slug)`, `tools(category_id, status)`, `blog_posts(slug, status, published_at)`, `audit_logs(created_at desc)`, `analytics_events(created_at, event_name)`.
- All edge functions: CORS, Zod validation, rate-limit via simple `request_log` table + per-IP counter.
- Run `supabase--linter` after every migration.

---

## Phase 2 - Growth

### 2.1 AI tools infrastructure
- Default provider: **Lovable AI Gateway** (no extra keys). Optional admin-switchable adapters for OpenAI/Anthropic/Gemini/OpenRouter via secrets added later.
- Tables: `ai_models, ai_prompts (tool_id, system, user_template, variables, version), ai_runs (user_id, tool_id, model, input, output, tokens_in, tokens_out, cost_credits, status), ai_credits (user_id, balance, lifetime), ai_credit_ledger`
- Edge function `ai-run` - validates plan/credits, calls gateway, streams response, debits credits, logs.

### 2.2 Workspaces (the differentiator)
- Extend existing `workspaces` + `workspace_members`. Add `projects, project_files, project_runs, project_versions, project_shares`.
- Storage bucket `project-files` (private, signed URLs).
- This is where retention comes from.

### 2.3 Community
- `forum_categories, threads, posts, post_votes, user_reputation, badges, user_badges, follows, bookmarks, feature_requests, feature_request_votes, roadmap_items, bug_reports`
- Trust-level system via reputation thresholds.

### 2.4 Favorites + history + notifications
- `favorites (user_id, tool_id)`, `recent_tools` (already client-side; mirror server-side for cross-device).
- `notifications (user_id, type, payload, read_at)` + `notification_preferences`.
- Realtime via Supabase Realtime channel `notifications:{user_id}`.

### 2.5 Public API + API keys
- `api_keys (user_id, prefix, hash, scopes, rate_limit, last_used)`, `api_request_logs`.
- Edge function `api-gateway` validates key (hashed lookup), enforces rate limit (token bucket in Postgres), proxies to internal tool functions.

---

## Phase 3 - Business

- Team workspaces billing (`workspace_subscriptions`, seat counts, SSO config table).
- Enterprise plans + custom pricing + quotes.
- Full audit log retention (cold storage to Supabase Storage parquet via weekly cron).
- Webhooks outbound (`webhooks, webhook_deliveries`) with HMAC signing.
- **Marketplace foundation**: `marketplace_listings, listing_versions, listing_reviews, listing_installs, developer_payouts`.
- Stripe Connect (or Paddle) actually wired - chosen at Phase 1.7 -> 3 transition.

---

## Phase 4 - Scale

- Split heavy modules (AI runs, analytics ingestion) into dedicated edge functions with their own rate limits.
- Introduce Meilisearch (external) only when Postgres FTS hits limits; until then stay on Postgres for cost + simplicity.
- White-label: `tenants, tenant_domains, tenant_themes` and tenant-scoped RLS on every table.
- Developer portal: OpenAPI spec auto-generated from edge function Zod schemas, hosted at `/developers`.
- Observability: structured logs in every edge function, Sentry frontend, Supabase log drains (when needed).

---

## Technical notes

- **Stack:** React 18 + Vite + TS (current) + Supabase Postgres + Supabase Edge Functions (Deno) + Supabase Storage + Resend.
- **RLS pattern:** SECURITY DEFINER helpers (`has_role`, `has_permission`, `is_workspace_member`) so policies never self-reference and avoid recursion.
- **Migrations order per module:** CREATE TABLE -> GRANT -> ENABLE RLS -> POLICIES -> indexes -> triggers (`updated_at`, audit) -> seed.
- **Speed safeguards:** rollup tables for all dashboards, partitioning for `analytics_events` and `audit_logs`, `staleTime` on TanStack Query, route-level code splitting for `/dashboard/admin/*`, no new bundle weight on landing/tool pages.
- **No breaking changes:** existing `toolCategories.ts` stays as fallback; the new `tools`/`categories` tables are read-additive. Tool pages keep current routes and behavior throughout Phase 1.

---

## Suggested delivery order (within Phase 1)

1. Auth/RBAC + permissions + audit_logs (1 migration set)
2. Settings + SEO + redirects + Resend wiring
3. Tools + categories CMS + rollups + admin CRUD
4. Blog CMS + admin CRUD + sitemap regen
5. Docs CMS + FTS search
6. Analytics ingestion + rollups + admin overview
7. Billing scaffolding (tables + webhook stubs)
8. Admin dashboard polish + audit viewer + linter pass

Each step is a self-contained PR-sized change; if any step regresses, it can be reverted without touching the others.

---

If you approve, I'll start Phase 1.1 (Auth/RBAC + permissions + audit_logs) first - one migration, one admin screen, zero changes to existing pages.
