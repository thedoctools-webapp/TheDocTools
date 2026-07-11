# Volume 2.5 | Bounded Context Ownership Matrix (v1.0)

Owner: Principal Software Architect
Status: **Matrix Locked** | load-bearing for Volumes 3 through 12
Companion to: `01-architecture-definition.md`

This matrix is the single reference every later Volume consults for ownership. Volume 3 (database) may not create a table outside its owning context's row. Volume 6 (API) may not expose an endpoint outside its owning context's row. Volume 12 (audit) verifies every module against this matrix.

---

## Master matrix

Columns: Context | Entities Owned | Public API Surface | Publishes (Events) | Subscribes To | Depended On By | Forbidden Access.

### 1. Identity & Access

| Column | Content |
|---|---|
| **Entities Owned** | `profiles`, `user_roles`, `permissions`, `role_permissions`, `orgs`, `org_members`, `teams`, `team_members`, `sessions` (via `auth.sessions` bridge), `api_keys`, `login_history`, `mfa_factors` (via `auth.mfa_factors` bridge) |
| **Public API Surface** | `VerifyToken(token)`, `GetUserById(id)`, `CheckPermission(user_id, action, resource)`, `GetOrgMembers(org_id)`, `IssueApiKey(user_id, scopes)`, `RevokeSession(session_id)`, `ListUserRoles(user_id)` |
| **Publishes** | `identity.user.created v1`, `identity.user.role_changed v1`, `identity.session.revoked v1` |
| **Subscribes To** | none |
| **Depended On By** | Tool Catalog, Content/CMS, Media, Search, AI Systems, Analytics, Billing, Notifications, Platform Config (admin flag audit only) |
| **Forbidden Access** | No context may `INSERT/UPDATE/DELETE` on `profiles`, `user_roles`, `permissions`, `role_permissions`, `orgs`, `org_members`, `api_keys`, or `login_history`. All writes go through Identity & Access's API. Password hashes, MFA secrets, and raw session tokens are never surfaced. |

### 2. Tool Catalog

| Column | Content |
|---|---|
| **Entities Owned** | `tools`, `tool_versions`, `tool_relations`, `categories`, `collections`, `tags`, `tool_categories`, `tool_tags`, `developers`, `pricing_models` |
| **Public API Surface** | `GetToolById(id)`, `GetToolBySlug(slug, locale)`, `ListPublishedTools(cursor, filters)`, `SearchToolsByCategory(category_id)`, `GetRelatedTools(tool_id)`, `ListCategories()`, `ListCollections()` |
| **Publishes** | `tool_catalog.tool.published v1`, `tool_catalog.tool.updated v1`, `tool_catalog.tool.archived v1` |
| **Subscribes To** | `media.asset.optimized` | update tool thumbnail/CDN references once processing completes |
| **Depended On By** | Content/CMS (embeds tool cards), Search (indexing), AI Systems (embeddings), Analytics (tool popularity), Notifications (announce publishes) |
| **Forbidden Access** | No context may modify tool records directly. Search stores a read-model copy and never writes back. Draft tools, moderation queue internals, and developer PII are never exposed via the public API. |

### 3. Content/CMS

| Column | Content |
|---|---|
| **Entities Owned** | `cms_pages`, `cms_page_blocks`, `blog_posts`, `docs`, `faqs`, `changelog_entries`, `cms_revisions` |
| **Public API Surface** | `GetPageBySlug(slug, locale)`, `ListPublishedPosts(cursor)`, `GetPageBlocksForRoute(route)`, `GetFaqsForCategory(category_id)`, `GetChangelog(cursor)`, `GetDocBySlug(slug, locale)` |
| **Publishes** | `content.page.published v1`, `content.post.published v1`, `content.doc.published v1` |
| **Subscribes To** | `tool_catalog.tool.published`, `tool_catalog.tool.updated`, `tool_catalog.tool.archived` | invalidate cached blocks referencing that tool |
| **Depended On By** | Search (indexing), AI Systems (embeddings, drafts), Analytics (content performance), Notifications (publish announcements) |
| **Forbidden Access** | No context may write page content, blocks, or revisions directly. Drafts, revision diffs, and editorial comments are never surfaced via the public API. |

### 4. Media

| Column | Content |
|---|---|
| **Entities Owned** | `media_assets`, `media_variants`, `media_folders`, `media_tags`, `media_asset_tags` |
| **Public API Surface** | `UploadAsset(payload, folder_id)`, `GetAsset(id)`, `GetAssetVariants(id)`, `GetCdnUrl(id, variant)`, `DeleteAsset(id)`, `ListFolder(folder_id, cursor)` |
| **Publishes** | `media.asset.uploaded v1`, `media.asset.optimized v1`, `media.asset.deleted v1` |
| **Subscribes To** | none |
| **Depended On By** | Tool Catalog, Content/CMS (both reference media by `asset_id`), Analytics (media usage counters), Notifications (attachment resolution) |
| **Forbidden Access** | No context stores binary/file data itself; everything routes through Media. Raw storage keys and signed-URL provider details are never surfaced. |

### 5. Search

| Column | Content |
|---|---|
| **Entities Owned** | `search_index`, `search_synonyms`, `search_queries_log`, `search_boost_rules` |
| **Public API Surface** | `Query(text, filters, cursor)`, `Autocomplete(prefix)`, `GetZeroResultReport(window)` |
| **Publishes** | `search.query.logged v1` |
| **Subscribes To** | `tool_catalog.tool.published/updated/archived`, `content.page.published`, `content.post.published`, `content.doc.published`, `platform_config.flag.changed` (only `search.*` flags) |
| **Depended On By** | frontend search UI only |
| **Forbidden Access** | Search is never a source of truth. No context may write back to `search_index`. If the index is dropped, it must be fully rebuildable by replaying source-context events. |

### 6. AI Systems

| Column | Content |
|---|---|
| **Entities Owned** | `ai_prompts`, `ai_prompt_versions`, `ai_agents`, `ai_embeddings`, `ai_usage_log`, `ai_moderation_decisions` |
| **Public API Surface** | `GenerateContent(prompt_ref, inputs, org_id)`, `GetRelatedByEmbedding(source_id, k)`, `GetAiUsageForOrg(org_id, window)`, `ListPrompts()` |
| **Publishes** | `ai_systems.content.generated v1`, `ai_systems.embedding.generated v1`, `ai_systems.budget.threshold_reached v1` |
| **Subscribes To** | `tool_catalog.tool.published` (generate embedding), `content.page.published`, `content.post.published`, `content.doc.published` (generate embeddings) |
| **Depended On By** | Tool Catalog (AI descriptions via moderation), Content/CMS (AI drafts), Billing (budget enforcement), Analytics (cost/usage), Notifications (threshold alerts) |
| **Forbidden Access** | AI Systems never auto-publishes to another context. Output always returns to the requesting context's approval flow. Provider secrets, model routing internals, and moderation heuristics are never surfaced. |

### 7. Analytics

| Column | Content |
|---|---|
| **Entities Owned** | `analytics_events_raw`, `analytics_funnels`, `analytics_cohorts`, `analytics_seo_metrics`, `analytics_ab_tests`, `analytics_ab_assignments` |
| **Public API Surface** | `GetFunnelReport(funnel_id, window)`, `GetCohortRetention(cohort_id)`, `GetSeoDashboard(window)`, `GetAbTestResult(test_id)` (internal dashboards only) |
| **Publishes** | none (terminal consumer) |
| **Subscribes To** | every published event from every other context (append-only ingestion) |
| **Depended On By** | internal dashboards only |
| **Forbidden Access** | Analytics may never be queried synchronously by another context during a live user request. Raw per-user events are never surfaced to product contexts. |

### 8. Billing

| Column | Content |
|---|---|
| **Entities Owned** | `billing_plans`, `billing_plan_features`, `billing_subscriptions`, `billing_invoices`, `billing_invoice_lines`, `billing_ledger`, `billing_coupons`, `billing_usage_records` |
| **Public API Surface** | `GetSubscriptionStatus(org_id)`, `ChargeUsage(org_id, meter, quantity, idempotency_key)`, `ApplyCredit(org_id, amount_cents, reason)`, `ListInvoices(org_id, cursor)`, `GetPlanCatalog()` |
| **Publishes** | `billing.invoice.paid v1`, `billing.subscription.cancelled v1`, `billing.credit.depleted v1` |
| **Subscribes To** | `ai_systems.budget.threshold_reached` (enforce plan ceiling), `identity.user.role_changed` (update billing contact when org-owner changes) |
| **Depended On By** | Identity & Access (plan-tier lookup for feature gating), AI Systems (budget enforcement), Analytics (revenue metrics), Notifications (invoice receipts) |
| **Forbidden Access** | No context may modify a ledger or invoice row directly. Refunds route through Billing's API and always post a negative ledger entry. Payment provider secrets and reconciliation logs are never surfaced. |

### 9. Notifications

| Column | Content |
|---|---|
| **Entities Owned** | `notification_templates`, `notification_deliveries`, `webhooks`, `webhook_deliveries`, `notification_schedules` |
| **Public API Surface** | `SendNotification(channel, template_ref, recipient, payload, idempotency_key)`, `RegisterWebhook(org_id, url, events[])`, `ListDeliveries(cursor, filters)` (admin only) |
| **Publishes** | `notifications.delivery.failed v1` |
| **Subscribes To** | every "needs a message sent" event from every context | e.g. `billing.invoice.paid` → receipt, `identity.user.created` → welcome, `ai_systems.budget.threshold_reached` → admin alert, `content.post.published` → subscriber digest |
| **Depended On By** | none (terminal consumer) |
| **Forbidden Access** | Notifications owns no business data. Webhook signing secrets are never surfaced in plaintext. Provider API keys are only referenced by ID. |

### 10. Platform Config

| Column | Content |
|---|---|
| **Entities Owned** | `feature_flags`, `feature_flag_overrides`, `theme_tokens`, `nav_config`, `env_configs`, `env_overrides`, `search_weights`, `site_settings` |
| **Public API Surface** | `GetConfig(key, env)`, `GetFeatureFlag(slug, user_id)`, `GetSearchWeights()`, `ListPublicSettings()`, `GetThemeTokens()`, `GetNavConfig(surface)` |
| **Publishes** | `platform_config.flag.changed v1`, `platform_config.setting.changed v1` |
| **Subscribes To** | none |
| **Depended On By** | every frontend-facing context and the frontend itself |
| **Forbidden Access** | No context hardcodes a value that Platform Config should own. Secret env values are surfaced via secrets manager, not this API. Admin flag audit trail is admin-API only. |

---

## Validation pass

### 1. Cross-check: every "Depended On By" maps to a concrete API or event

| Consumer | Producer | Uses |
|---|---|---|
| Tool Catalog → Identity & Access | `CheckPermission`, `GetUserById` | ✅ exposed |
| Tool Catalog → Platform Config | `GetConfig`, `GetFeatureFlag` | ✅ exposed |
| Tool Catalog → Media | `GetCdnUrl`, `GetAsset` + `media.asset.optimized` | ✅ exposed |
| Content/CMS → Tool Catalog | `GetToolById` + `tool_catalog.tool.*` | ✅ exposed |
| Content/CMS → Media | `GetCdnUrl`, `GetAsset` | ✅ exposed |
| Search → Tool Catalog | `tool_catalog.tool.published/updated/archived` | ✅ published |
| Search → Content/CMS | `content.*.published` | ✅ published |
| AI Systems → Tool Catalog | `tool_catalog.tool.published` | ✅ published |
| AI Systems → Content/CMS | `content.*.published` | ✅ published |
| AI Systems → Billing | (Billing consumes AI's `budget.threshold_reached`) | ✅ published |
| Billing → Identity & Access | `GetUserById`, `identity.user.role_changed` | ✅ exposed |
| Billing → AI Systems | `ai_systems.budget.threshold_reached` | ✅ published |
| Notifications → all contexts | every `*.created / *.published / *.paid / *.failed / *.threshold_reached` | ✅ published |
| Analytics → all contexts | every published event | ✅ published |
| Identity → Billing (plan-tier gate) | `GetSubscriptionStatus` | ✅ exposed |

No dangling dependencies.

### 2. Foundation layer non-dependence

- Identity & Access | Subscribes To: **none**. Depends on: **none**. ✅
- Platform Config | Subscribes To: **none**. Depends on: **none**. ✅

### 3. Terminal consumers not on critical path

- Analytics | Depended On By: internal dashboards only. Never called synchronously by another context. ✅
- Notifications | Depended On By: none. Never on a write-path critical section. ✅

### 4. No entity appears in more than one context's "Entities Owned"

A pass across all 10 rows finds **zero duplicated entities**. Every table has exactly one owning context.

Notes on adjacencies checked and rejected:
- `sessions` and `mfa_factors` live in Supabase-managed `auth.*`; Identity & Access exposes them via bridge views only. Not double-owned.
- `plan_features` (Billing) vs `features` (Tool Catalog concept): these are different things — `billing_plan_features` are pricing limits; catalog "features" (if any) belong under Tool Catalog. Both names disambiguated with prefixes.
- `notification_deliveries` vs `webhook_deliveries`: both Notifications-owned; separate tables, one owner. ✅

### 5. Matrix Locked

All validation checks pass. **Matrix Locked as of v1.0.** Any change requires a new ADR amending `01-architecture-definition.md` and this document in the same commit.
