# DocTools backend + role dashboards (A to Z)

Goal: one identity/permission system, one dashboard shell, and role-scoped
dashboards for Admin, Content Editor, SEO, Support, Growth, Developer Partner
and Subscribers. Payments are scaffolded only - no Stripe or PayPal wiring yet.

Guardrail kept throughout: no user file content is ever stored. The database
holds identity, catalogue content, billing metadata and anonymous counters.

## What already exists (reuse, do not rebuild)

The backend is far past a blank slate. Already present and working: accounts
with email/password + Google, two-factor with enrolment screen, roles and a
permission catalogue, audit logging, notifications, feature flags, plans,
subscriptions, invoices, API keys, blog, CMS, tools catalogue (354 live tools),
favourites, analytics counters, compliance records, and an admin console with
50+ pages.

So this is a consolidation and completion project, not a greenfield build. The
work is: fill the real gaps, replace the role checks with one permission
function, and put every role behind a single shell.

## Gaps to close (the actual build list)

Missing tables: `tool_content` (per-tool description/how-to/FAQ/SEO with its own
draft->review->published state and locale), `tool_usage_stats` (tool_id, date,
run_count, unique_users), `personas` + `persona_tools`, `recent_activity`,
`canvas_sessions`, `redirects`, `keyword_watchlist`, `sitemap_overrides`,
`site_settings`.

Existing tables to extend: `profiles` gets `plan_id`, `last_login_at`,
`suspended_at`, `default_role`. `favorites` already keys on tool slug - keep it.

## Phase plan

**Phase 1 | Permission spine.** Add the nine roles (admin, content_editor,
seo_specialist, support, growth_marketing, developer_partner, subscriber_free,
subscriber_pro, subscriber_team) to the role type, seed the permission matrix
into `role_permissions`, and write one `has_permission(user_id, permission_key)`
function used by every policy. New signups default to subscriber_free via a
signup trigger. Role changes go through one admin function that writes an audit
row atomically. `audit_logs` gets insert-only policies - no update, no delete,
for anyone including admin.

**Phase 2 | Shared dashboard shell.** One `<AppShell>`: top bar (logo, Cmd+K
search, notification bell, theme toggle, account menu with sign out),
permission-driven sidebar, breadcrumb, content area. The sidebar is generated
from a single navigation registry where each entry declares a permission key;
it renders what the signed-in user is allowed to see, so promoting a user
changes their sidebar with no code change. Every dashboard root is an Overview
with 3-4 KPI cards and a real empty state - never a blank page.

**Phase 3 | Server-side 2FA enforcement.** Privileged roles (admin, editor, seo,
support, growth) must present a second factor. Enforced in the policy layer via
the session assurance level, not only in the UI, so the API refuses privileged
reads and writes on a single-factor session. The existing enrolment screen is
reused.

**Phase 4 | Admin dashboard (10 pages).** Overview, Users & Roles (search, role
change, suspend), Tool Catalog (inline edit, bulk category move - and the public
tool count reads `count(*)` from this table, never a hardcoded number), Content
Queue (everything in review across tool content and blog), Billing & Plans
(plans editable, subscriptions/invoices read-only), Analytics (signups over
time, runs by category, top 10 tools), Audit Log (filter + CSV export),
Feature Flags, Compliance Center, Settings (site name, support email,
maintenance mode). Tables paginate and search on the server. Destructive actions
confirm first and always audit.

**Phase 5 | Content Editor dashboard.** Overview (drafts awaiting review,
published this month, stale after 90 days), Tool Content Library with a
rich-text editor, Blog with the publish workflow, Personas & Tool Sets with
drag-and-drop assignment, Media Library (icons and blog images only), My Drafts,
Approval Queue. Workflow draft -> in_review -> published -> archived, every
transition audited. SEO fields appear in the same form but read-only for this
role.

**Phase 6 | SEO dashboard.** Overview (missing meta descriptions, duplicate
titles, tool-count reconciliation against frontend copy), Meta & Schema bulk
editor with find-and-replace, Sitemap Manager with per-URL exclude, Redirects
(301/302), Keyword Watchlist, and SERP Preview fed live from the row being
edited. This role can edit SEO fields, slugs and redirects only - never the
description body or blog body, enforced by column-level permissions.

**Phase 7 | Subscriber dashboards.** Overview, Favourites (synced), Recently
Used (last 20), Account Settings (profile, password, 2FA, delete account with a
GDPR export-then-delete flow). Pro/Team add Saved Canvas Sessions, Billing &
Invoices history, Team Seats with invite by email and seat limits, and a
priority-support badge. Free tier shows a quiet Upgrade card on Overview after
3 Canvas uses, opening a Plans page fed from the `plans` table.

**Phase 8 | Support + Growth + Developer Partner dashboards.** Support: ticket
queue, assignment, SLA timers, canned replies. Growth: signup funnel, referral
and campaign counters, newsletter, experiment results. Developer Partner: API
keys, usage and rate-limit view, submitted tool listings.

**Phase 9 | Payment scaffold only.** A provider-agnostic billing layer: plans
and prices in the database, a `billing_events` table, a checkout-intent
function and a webhook endpoint shell that validates and records events but has
no provider SDK attached. Adding Stripe or PayPal later is a config plus one
adapter file - no schema or UI rework. Dunning rules (3-day grace, then
downgrade to Free) and the failure email are defined now and fire once a
provider is attached.

**Phase 10 | Hardening.** Deny-by-default check across every table, automated
privilege-escalation tests (each role attempts every forbidden write),
end-to-end tests for the acceptance criteria, and a permission-matrix document
generated from the database so docs cannot drift.

## How I would improve on your brief

These are additions I recommend, not changes to what you asked for:

1. **Permission keys, not role names, in code.** Your brief already says this;
   I would go further and generate the sidebar and route guards from one
   registry so a new page cannot ship without declaring its permission.
2. **Tool content versioning.** Keep a revision row per save so an editor can
   diff and roll back, instead of only a status field.
3. **Localisation from day one.** `tool_content` already has `locale` - add a
   translation status view so you can see coverage per language before you
   commit to a second market.
4. **Anonymous run counters via a batched increment.** Per-run inserts will get
   expensive at 354 tools; increment a daily row instead, which also keeps the
   privacy promise airtight.
5. **Break-glass admin access** with second-admin approval and a 15-minute TTL,
   so a lost admin account is recoverable without a back door.
6. **Impersonation, read-only.** Support needs to see what a user sees; make it
   audited, time-boxed and write-blocked.
7. **Scheduled content and embargoed publishing** for blog and tool content, so
   launches can be queued.
8. **A public trust page backed by `compliance_docs`**, so badges are real
   records rather than static images.
9. **Quotas per plan expressed as data** (feature flags plus numeric limits in
   the plan row) so a new tier needs no code.
10. **Per-role KPI definitions stored in the database** so Overview cards can be
    retuned without a deploy.

## Notes

Design tokens stay as they are - the app already runs the dark steel theme with
the slate surfaces, teal accent, amber "new" tags and green status colour, and
the same radii. No new colours are introduced.
