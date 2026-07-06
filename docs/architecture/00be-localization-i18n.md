# Localization & Internationalization (i18n) Platform Architecture

Owner: Principal Platform Architecture
Audience: Senior engineers, localization, platform, SRE, security
Horizon: 2026 → 2030
Stack: React 18 + Vite 5 + TypeScript 5 + Tailwind v3 (frontend) | Lovable Cloud (Supabase Postgres 15, Storage, Edge Functions on Deno) | Future: multi-region CDN, dedicated Translation Management Service

Standards of record: Unicode CLDR 45+, BCP 47 language tags, ICU MessageFormat 2, Unicode plural rules (CLDR), IANA time zone database, ISO 4217 currencies, ISO 3166 regions, W3C Internationalization.

Companion modules: [02-rbac.md](./02-rbac.md), [08-notifications.md](./08-notifications.md), [10-admin.md](./10-admin.md), [11-audit.md](./11-audit.md), [16-multitenant.md](./16-multitenant.md), [00bc-site-settings.md](./00bc-site-settings.md), [00bd-branding.md](./00bd-branding.md).

---

## 1. Localization Overview

### 1.1 Purpose
The Localization platform delivers every human-readable string, formatted date, number, currency, and locale-sensitive asset across the SaaS product to the right user in the right language at the right time, with tenant-level policy, translator workflow, and continuous-localization pipelines.

### 1.2 Business goals
- Ship in N languages without N code branches; new languages by configuration, not deploy.
- Support enterprise contracts that require specific locales (EU compliance, JP/KR APAC expansion, MENA RTL).
- Reduce time-to-market for new locales from months to weeks (continuous localization).
- Guarantee formatting correctness (dates, currencies, plurals) for legal, invoice, and contractual surfaces.

### 1.3 Technical goals
- ICU MessageFormat 2 as the wire format for every translatable message.
- CLDR-driven pluralization, number, date, currency, list, and unit formatting; never handwritten rules.
- Runtime language switch < 100 ms with cache-warm; SSR sends the correct language on first byte.
- Deterministic fallback chain: user → workspace → tenant → env → platform default → source locale.
- Every translation change audited, versioned, and rollback-safe.

### 1.4 Responsibilities
- Own the language/locale registry, translation store, formatter APIs, and translator workflow.
- Deliver translation bundles to clients (lazy, per-namespace, per-locale) with CDN edge caching.
- Provide React hooks (`useT`, `useLocale`, `useFormat`) and edge middleware for SSR locale resolution.
- Emit CloudEvents on every mutation for cache invalidation and downstream consumers.

### 1.5 Module boundaries (non-goals)
- Not a machine translation vendor | AI-assisted translation is a pluggable adapter (future AI Platform).
- Not a CMS | long-form marketing content lives in module 04 with its own translation flow (still uses this module's primitives).
- Not a currency conversion engine | uses ISO 4217 formatting; FX rates live in Billing/Payments.
- Not a TZ database owner | consumes IANA tz data; ships the CLDR + tz snapshot version explicitly.

### 1.6 Integration strategy
- Publishes `com.doctools.i18n.v1.*` CloudEvents.
- Registers under Site Settings as `i18n.*` typed projection (module 00bc).
- Exposes edge middleware `resolveLocale(req)` used before React mounts.

---

## 2. Localization Domain Model

```
languages 1──N locales                (BCP 47 tag: language + region + script)
regions 1──N locales
locales 1──N translation_bundles
translation_namespaces 1──N translation_keys 1──N translation_values (per locale)
translation_keys 1──N translation_versions (immutable history)
translation_bundles 1──1 pluralization_rules (CLDR-derived, cached)
locales 1──1 formatting_rules          (numbers, dates, times, currency, lists, units)
currencies (ISO 4217)                  (referenced by billing surfaces)
time_zones (IANA)                      (referenced by user profiles)
localized_assets                       (per-locale images, videos, PDFs)
rtl_configurations                     (per-locale layout hints)
audit_records                          (hash-chained mutations)
```

### 2.1 Entities and responsibilities

| Entity | Responsibility |
|---|---|
| `Language` | ISO 639-1/2/3 code + display name in self + English |
| `Locale` | BCP 47 tag `en-US`, `pt-BR`, `ar-EG`, `zh-Hant-HK`; script/region-aware |
| `Region` | ISO 3166 country/region; used for default currency and formatting |
| `Translation` | Aggregate of key + values across locales for a namespace |
| `TranslationNamespace` | Grouping (e.g., `dashboard`, `emails.invoice`, `errors`); load unit |
| `TranslationKey` | Stable dot-namespaced identifier + source text + variables + context |
| `TranslationValue` | ICU MessageFormat string per (key, locale, version) |
| `TranslationVersion` | Immutable snapshot of key + values at publish time |
| `TranslationBundle` | Locale × namespace shipped to client; compiled JSON + hash |
| `PluralizationRule` | CLDR category set for a locale (`zero, one, two, few, many, other`) |
| `FormattingRule` | Locale defaults for number/date/currency/list/unit |
| `Currency` | ISO 4217 code, minor unit, symbol, position |
| `TimeZone` | IANA tz identifier; DST rules from tz database |
| `LocalizedAsset` | Per-locale binary (e.g., localized OG image, contract PDF) |
| `RTLConfiguration` | Direction, bidi isolation defaults, mirror-eligible asset flags |
| `AuditRecord` | Hash-chained mutation log |

Invariants:
- Every locale is a valid BCP 47 tag; canonicalized on write (`en_us` → `en-US`).
- Every translation key has a defined source locale (default `en-US`); missing translations fall back deterministically.
- All plural forms produced by CLDR data; never manual `if count == 1`.
- Keys are stable, dot-namespaced, never renamed | only deprecated with successor pointer.

---

## 3. Localization Hierarchy

Precedence (highest wins):

```
7. Emergency override         (support-driven force-locale, TTL, audit)
6. User preference            (profile setting)
5. URL/query hint             (`?lang=` or path prefix `/de/...`)
4. Session cookie             (last resolved locale)
3. Workspace language         (future; enterprise sub-team default)
2. Organization language      (tenant default)
1. Environment default        (prod vs staging)
0. Platform default           (source locale, `en-US`)
```

### 3.1 Browser language detection
On first visit with no cookie/preference, resolve via `Accept-Language` header against enabled locales using CLDR language matcher (best-match, not lookup) so `pt` → `pt-BR` when only `pt-BR` is enabled.

### 3.2 Fallback resolution
- Missing key in `pt-BR` → try `pt` → source locale `en-US` → key marker `[missing:key]` in dev, silent fallback in prod.
- Fallback chain configurable per tenant; recorded in audit.
- Never fall back to a different tenant's translations; never fall back across brand namespaces.

### 3.3 Override rules
- URL prefix always wins for shareable/deep-linked pages (SEO).
- User preference persists across sessions once set explicitly.
- Enterprise `enforce_locale` mode disables user override for specific surfaces (invoices, legal).

---

## 4. Localization Features

- **Languages**: enabled per tenant from a platform-wide catalog; feature-flag gated.
- **Locales**: multiple locales per language (`en-US`, `en-GB`, `en-AU`); each independent.
- **Namespaces**: `common`, `auth`, `dashboard`, `emails.*`, `errors`, `legal.*`; per-route load subset.
- **Pluralization**: ICU `{count, plural, =0{...} one{...} other{...}}` compiled with CLDR rules.
- **Gender rules**: ICU `{gender, select, female{...} male{...} other{...}}`; grammatical gender handled at translation authoring, not code.
- **Date formatting**: `Intl.DateTimeFormat` with CLDR skeletons; per-locale calendars (Gregorian, Hijri, Japanese).
- **Time formatting**: 12/24h from locale defaults, user-overridable.
- **Number formatting**: `Intl.NumberFormat` with locale grouping/decimal separators; scientific/compact notation supported.
- **Currency formatting**: `Intl.NumberFormat` with `currency`; symbol position per locale; minor units per ISO 4217.
- **Measurement units**: metric vs imperial per region default, user-overridable; `Intl.NumberFormat` unit style.
- **Lists**: `Intl.ListFormat` for conjunction/disjunction.
- **Relative time**: `Intl.RelativeTimeFormat` ("in 3 days", "hace 2 horas").
- **Localized images**: served via `<picture>` with locale-scoped sources.
- **Localized emails**: templates rendered per recipient locale with per-tenant brand.
- **Localized notifications**: in-app, push, email all locale-aware.

---

## 5. Internationalization Engine

- **Runtime language switching**: `setLocale(tag)` swaps bundles, updates `<html lang dir>`, invalidates memoized formatters, rerenders subscribers. Target < 100 ms with warm cache.
- **Translation loading**: per (locale, namespace) bundle; fetched from CDN with `Cache-Control: public, max-age=31536000, immutable` because URL includes content hash.
- **Lazy loading**: only namespaces touched by the current route are loaded; prefetch hints for likely-next routes.
- **Translation caching**: L1 in-proc Map keyed by `(locale, namespace, hash)`; L2 Service Worker for offline; L3 CDN; L4 Postgres.
- **Namespace loading**: bundle manifest maps namespace → hashed URL; manifest cached with short TTL + stale-while-revalidate.
- **Fallback resolution**: chain walked at compile time (bundle merge) and at runtime for last-resort keys.
- **Dynamic variables**: ICU placeholders (`{name}`, `{count, number}`, `{when, date, ::yMd}`); type-checked at build from generated types.
- **Context-based translations**: `t(key, { context: 'button' })` chooses among variants sharing a key.
- **RTL support**: `dir="rtl"` on `<html>` for RTL locales; CSS logical properties (`margin-inline-start`, `padding-block`) enforced by lint; bidi isolation (`&lrm;`, `<bdi>`) for mixed-content.

### 5.1 Message format
ICU MessageFormat 2 chosen for:
- Named placeholders with formatters.
- Plurals + selects composable.
- Standardized, tool-agnostic (works with Crowdin, Lokalise, Phrase, Smartling, GitHub Copilot).
- Round-trippable to XLIFF 2.1 for TMS interchange.

### 5.2 Generated types
Build step generates a TypeScript union of keys per namespace so `t('dashboard.header.title')` is type-safe and unknown keys fail compilation.

---

## 6. Translation Management

- **Translation editor**: in-app web UI at `/admin/i18n`, table + inline editor per key × locale; shows source, context, screenshot (future), variables.
- **Translation workflow**: `draft → in_review → approved → published`; publish is atomic per namespace × locale.
- **Drafts**: unpublished changes; not shipped to clients.
- **Approvals**: two-person for legal/emails; single approver for dashboard/UI; configurable per namespace.
- **Publishing**: creates immutable `translation_version` and new bundle hash; CDN URL changes; clients pick up via manifest.
- **Versioning**: full per-key history; point-in-time restore up to 90 days.
- **Rollback**: publish a prior version; deterministic and side-effect-free.
- **Import**: XLIFF 2.1, JSON (flat + ICU), CSV, PO/POT; dry-run diff first.
- **Export**: same formats + signed manifest for TMS handoff.
- **Translation memory (future)**: reuse of prior translated segments; fuzzy match scoring; suggestion inline in editor.
- **Screenshot context (future)**: link screenshots to keys (via storybook stories) for translator context.

---

## 7. Relationships

- **Users**: preferred locale on profile; overrides tenant default when set.
- **Organizations**: default and enabled locales per tenant.
- **Site Settings (00bc)**: `i18n.*` category (default, enabled, fallback chain, enforce modes).
- **Branding (00bd)**: localized logos/OG images; per-locale email chrome.
- **Dashboard**: `/admin/i18n/*` translator + admin surfaces.
- **Notifications (08)**: locale-aware rendering; recipient locale passed on send.
- **Billing (07)** / **Payments**: currency formatting, invoice locale, tax label localization.
- **Analytics (06)**: locale usage, missing-key events, RTL error rates.
- **Administration (10)**: translator role assignments, publish approvals.
- **Future AI Platform**: MT suggestion, QA (glossary compliance), style/tone suggestions.

---

## 8. REST API Architecture

Base: `/api/v1/i18n`.

| Method | Path | Purpose | Permission |
|---|---|---|---|
| GET | `/languages` | Platform language catalog | authenticated |
| GET | `/locales` | Enabled locales for tenant | authenticated |
| PATCH | `/locales` | Enable/disable locales for tenant | `i18n.write` |
| GET | `/bundles/manifest?locale=` | Hashed bundle URLs per namespace | public (edge-cached) |
| GET | `/bundles/:locale/:namespace/:hash.json` | Bundle (immutable) | public (CDN) |
| GET | `/keys?ns=&locale=` | List keys with values for editor | `i18n.read` |
| PATCH | `/keys/:id/values/:locale` | Update translation value (draft) | `i18n.write` |
| POST | `/keys/:id/publish?locale=` | Publish a specific value | `i18n.approve` |
| POST | `/namespaces/:ns/publish?locale=` | Publish all in namespace | `i18n.approve` |
| POST | `/versions/:id/rollback` | Rollback | `i18n.approve` |
| POST | `/import` (XLIFF/JSON/CSV/PO) | Dry-run then apply | `i18n.import` |
| GET | `/export?format=xliff|json|csv|po` | Signed export | `i18n.export` |
| POST | `/validate` | Validate ICU MessageFormat + variables | `i18n.write` |
| GET | `/settings` / `PATCH /settings` | Locale settings (default, enabled, fallback) | `i18n.write` |
| POST | `/missing` | Client reports missing key (rate-limited) | authenticated |

Idempotency on all mutating routes; imports mandate dry-run report before apply.

---

## 9. Database Design

All in `public`; every `CREATE TABLE` ships GRANT + RLS + POLICY.

```sql
languages (code text PK, name_en text, name_native text, iso_639_1 text, iso_639_3 text)
regions (code text PK, name_en text, iso_3166_alpha2 text, default_currency text)
locales (id, tag text UNIQUE, language_code FK, region_code FK NULL,
         script text NULL, direction ENUM(ltr,rtl) NOT NULL,
         is_platform_enabled bool, is_source bool DEFAULT false)
tenant_locales (tenant_id, locale_tag, is_enabled bool, is_default bool,
                enforce_on jsonb, PRIMARY KEY(tenant_id, locale_tag))
translation_namespaces (id, slug text UNIQUE, description text,
                        approval_policy ENUM(single,two_person))
translation_keys (id, namespace_id FK, key text, source_locale_tag text,
                  variables jsonb, context text, deprecated_at,
                  successor_key text, UNIQUE(namespace_id, key))
translation_values (id, key_id FK, locale_tag text, message text,
                    status ENUM(draft,in_review,approved,published),
                    updated_by, updated_at, published_at,
                    UNIQUE(key_id, locale_tag))
translation_versions (id, key_id FK, locale_tag text, message text,
                      published_at, published_by)
translation_bundles (id, tenant_id, locale_tag, namespace_id FK,
                     compiled jsonb, hash text, published_at,
                     UNIQUE(tenant_id, locale_tag, namespace_id, hash))
formatting_rules (locale_tag PK, numbers jsonb, dates jsonb, currency jsonb,
                  units jsonb, list jsonb)
currencies (code text PK, minor_unit int, symbol text, symbol_position text)
time_zones (id text PK, region text, offset_minutes int, dst bool)
localized_assets (id, key text, locale_tag, asset_handle text, role text,
                  UNIQUE(key, locale_tag, role))
i18n_audit_logs (id, actor_id, action, key_id, locale_tag, before, after,
                 reason, prev_hash text, hash text, created_at)
missing_key_reports (id, tenant_id, locale_tag, namespace_slug, key,
                     count int, first_seen, last_seen,
                     UNIQUE(tenant_id, locale_tag, namespace_slug, key))
```

Indexes:
- `translation_values (key_id, locale_tag)` UNIQUE, `(locale_tag, status)`.
- `translation_bundles (tenant_id, locale_tag, namespace_id, hash)` UNIQUE.
- `missing_key_reports (tenant_id, locale_tag, last_seen DESC)`.
- `i18n_audit_logs (key_id, created_at DESC)`; hash chain via trigger.

Partitioning: `i18n_audit_logs` monthly beyond 50 M rows; `translation_versions` similarly.

RLS: all tenant-scoped tables filter by `tenant_id = current_setting('app.tenant_id')::uuid` and permission slug via `has_permission()`. Platform catalog tables (`languages`, `regions`, `locales`, `currencies`, `time_zones`) readable by `authenticated`, writable by `super_admin`.

Grants (illustrative):
```sql
GRANT SELECT ON public.languages, public.regions, public.locales,
                 public.formatting_rules, public.currencies,
                 public.time_zones TO anon, authenticated;
GRANT SELECT ON public.tenant_locales, public.translation_namespaces,
                 public.translation_keys, public.translation_values,
                 public.translation_bundles TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.tenant_locales,
                 public.translation_values, public.missing_key_reports TO authenticated;
GRANT ALL ON ALL TABLES IN SCHEMA public TO service_role;
```

---

## 10. Folder Structure

```
modules/
  localization/
    controllers/          Thin HTTP handlers
      bundle.controller.ts
      keys.controller.ts
      values.controller.ts
      import-export.controller.ts
      settings.controller.ts
    services/             Use-case orchestration
      bundle-compiler.service.ts
      publisher.service.ts
      rollback.service.ts
      import.service.ts
      export.service.ts
      missing-reporter.service.ts
      locale-resolver.service.ts
    repositories/         Postgres access
      locale.repo.ts
      key.repo.ts
      value.repo.ts
      bundle.repo.ts
      version.repo.ts
    entities/             Domain models (pure)
      locale.ts
      translation-key.ts
      translation-value.ts
      bundle.ts
    dto/                  Zod schemas
      import.dto.ts
      publish.dto.ts
    validators/           ICU parser, variable check, BCP 47, plural coverage
      icu.validator.ts
      bcp47.ts
      variable-check.ts
      plural-coverage.ts
    middleware/
      resolve-locale.ts   (edge middleware for SSR)
      require-permission.ts
    translations/         Translation-specific subdomain
      workflow.ts
      approval.ts
      diff.ts
    languages/            Language catalog seeder
      seed.ts
    locales/              Locale-specific derivations (RTL flag, script)
      canonicalize.ts
      matcher.ts          (CLDR best-match)
    formatters/           Locale-aware format helpers (Intl wrappers)
      number.ts
      currency.ts
      date.ts
      relative-time.ts
      list.ts
      unit.ts
    rtl/                  RTL detection, bidi helpers
      direction.ts
      bidi.ts
    import-export/        XLIFF/JSON/CSV/PO adapters
      xliff.ts
      json.ts
      csv.ts
      po.ts
    events/               CloudEvents producers/consumers
      publish.ts
      handlers/
    routes/
      index.ts
    config/
      defaults.ts
      seeds/              Platform-enabled locales, formatting rules snapshot
    tests/
      unit/  integration/  a11y/  rtl/  load/
shared/                    Cross-module utilities

app/ (frontend)
  i18n/
    hooks/                useT, useLocale, useFormat
    provider/             <I18nProvider>, bundle loader, manifest fetcher
    ssr/                  resolveLocale edge middleware (matches backend)
    generated/            typed key unions per namespace
    components/           <Trans>, <FormattedNumber>, <FormattedDate>, <BdiText>
```

Each backend directory has a single reason to change (Clean Architecture separation).

---

## 11. Validation Rules

- **Language codes**: ISO 639-1 preferred, fallback 639-3; validated against seed catalog.
- **Locale codes**: BCP 47 syntax + canonicalization; unknown region/script rejected.
- **Translation keys**: `^[a-z][a-z0-9_.]*$`; max 128 chars; no reserved prefixes (`_`, `system.`).
- **Namespaces**: `^[a-z][a-z0-9_.-]*$`; max 64; declared in a manifest.
- **Variables**: ICU parse succeeds; all variables in source key present in every locale value (missing → validation error).
- **Plural rules**: every plural placeholder covers all CLDR categories required by the locale (`ar` needs `zero, one, two, few, many, other`; `en` needs `one, other`).
- **Currencies**: ISO 4217 code; minor units match; unknown code rejected.
- **Time zones**: IANA identifier from bundled tz snapshot version; deprecated aliases rewritten on write.
- **Imports**: file size ≤ 20 MB; MIME allow-list; schema validated per format; malicious XLIFF (XXE) blocked by hardened parser (no external entities, no DOCTYPE).

---

## 12. Security

- **Translation permissions**: `i18n.read`, `i18n.write`, `i18n.approve`, `i18n.import`, `i18n.export`, per namespace where finer granularity needed (`i18n.legal.approve`).
- **RBAC integration**: reuses `has_permission()`; translator role predefined in role catalog.
- **Organization isolation**: RLS + tenant GUC; bundle URLs are tenant-scoped when tenant has overrides, otherwise shared.
- **Import validation**: hardened XML parser (defusedxml-style), size caps, schema check, dry-run diff required before apply, checksum on import file recorded.
- **Audit logging**: hash-chained; every value change captured; publishes and rollbacks logged separately.
- **Version protection**: `translation_versions` writes only via SECURITY DEFINER; no direct DML.
- **XSS in translations**: rendering pipeline treats translation strings as text by default; `<Trans>` component allows a whitelisted subset of components as slot children only, never `dangerouslySetInnerHTML` on raw messages.
- **OWASP**:
  - A03 injection: parameterized SQL; ICU parser is grammar-based, not eval.
  - A04 insecure design: variable validation prevents translator-injected placeholders leaking data.
  - A05 misconfig: bundle URLs are content-addressed and immutable.
  - A08 integrity: bundle hash checked at client after fetch.
  - A10 SSRF: import URLs (if allowed) SSRF-safe fetch.

---

## 13. Performance

- **Translation caching**: L1 in-proc Map; L2 Service Worker; L3 CDN with immutable URLs; L4 Postgres.
- **CDN**: bundles served via Lovable Assets CDN with content-hashed URLs; near-100% hit ratio.
- **Lazy loading**: per-namespace bundles; route-based prefetch; ≤ 30 KB gzipped per namespace target.
- **Namespace splitting**: rule of thumb ≤ 300 keys per namespace to keep bundle payloads bounded.
- **Compression**: gzip and brotli precomputed at bundle publish; served via `Accept-Encoding`.
- **Database indexing**: hot query `resolve_bundle(tenant, locale, ns)` uses composite index; upsert path uses partial index on `status='draft'`.
- **Edge delivery**: manifest cached at edge with 60 s TTL + SWR; bundles immutable.
- **Runtime optimization**: memoized `Intl.*` formatter instances per (locale, options); single ICU parser instance per bundle.

SLOs:
- Bundle TTFB p95 < 50 ms globally.
- `t(key)` p99 < 1 µs (in-proc lookup after bundle loaded).
- Locale switch p95 < 100 ms with warm cache; < 500 ms cold.

---

## 14. Monitoring

Metrics:
- `i18n_translation_coverage{tenant,locale,ns}` (gauge, %).
- `i18n_missing_key_total{locale,ns,key}` (sampled 1%; DB `missing_key_reports` holds full counts).
- `i18n_fallback_total{from_locale,to_locale,ns}` (counter).
- `i18n_bundle_fetch_total{locale,ns,result}`.
- `i18n_import_total{format,result}`.
- `i18n_locale_switch_duration_seconds` (histogram).
- `i18n_rtl_layout_error_total{locale}` (client-reported).
- `i18n_publish_total{ns,locale}` and `i18n_rollback_total{reason}`.

Alerts:
- Coverage drop > 5% for a locale within 24 h ⇒ notify localization lead.
- Missing-key spike (single key > 1k/day) ⇒ open ticket in translator queue.
- Bundle 5xx > 0.1% for 10 min ⇒ page platform on-call.
- Rollback rate > 3/hour ⇒ investigation.

Dashboards: coverage matrix (locale × namespace), missing-key top 100, translator throughput, publish velocity.

---

## 15. Logging & Auditing

- **Translation logs**: structured JSON, `request_id`, actor, key, locale, before/after.
- **Import logs**: file hash, format, dry-run report, apply diff, actor.
- **Export logs**: filter, format, signature, recipient (if provided).
- **Publishing logs**: per-namespace atomic publish, bundle hash, previous hash.
- **Rollback logs**: from → to version, reason, actor.
- **Security logs**: import parser rejections, oversized files, malicious XML detections; forwarded to SIEM.
- **Audit logs**: hash-chained (module 11); tamper-evident.
- **Compliance logs**: quarterly signed digest per tenant for regulated tenants.

---

## 16. Event-Driven Architecture

CloudEvents (`com.doctools.i18n.v1.*`):

| Event | Producer | Consumers |
|---|---|---|
| `language.added` | admin | catalog cache invalidator, admin dashboard |
| `language.updated` | admin | same |
| `translation.imported` | import.service | audit, notifications |
| `translation.published` | publisher | CDN cache invalidator (manifest), analytics, client realtime bridge |
| `translation.rolled_back` | rollback.service | audit, notifications, on-call |
| `locale.changed` | user/session | analytics (usage), personalization |
| `fallback.triggered` | client SDK (sampled) | analytics, missing-key aggregator |
| `translation.missing_detected` | client SDK | `missing_key_reports` upsert, translator queue |
| `localization.updated` | settings write | Site Settings cache invalidator |

Delivery: at-least-once via internal bus (Postgres LISTEN/NOTIFY → NATS/Kafka post-2027). Consumers idempotent by `event.id`.

---

## 17. Integration Strategy

- **Site Settings (00bc)**: `i18n.*` category holds default, enabled locales, fallback chain, enforce modes; approvals reuse settings workflow.
- **Branding (00bd)**: localized logos/OG assets; per-locale email chrome.
- **Users**: locale preference on profile (whitelisted user setting).
- **Organizations (16)**: default and enabled locales per tenant.
- **Dashboard (10)**: `/admin/i18n/*` translator/admin surfaces.
- **Notifications (08)**: recipient locale passed on send; email/SMS/push rendered in recipient locale.
- **Billing (07)** / **Payments**: invoice locale, currency formatting, tax label localization.
- **Analytics (06)**: locale usage, missing-key events, RTL error rates.
- **Administration (10)**: translator role, publish approval delegation.
- **Future AI Platform**: MT suggestions, glossary QA, tone/style checks; adapters via Integrations module.

---

## 18. Testing Strategy

- **Unit**: BCP 47 canonicalization, CLDR matcher, ICU parser, variable coverage validator, plural coverage validator.
- **Integration**: import → dry-run → apply → publish → bundle fetch → client hydrate; rollback determinism.
- **Translation**: golden bundles per (tenant, locale, namespace); diff on PR.
- **RTL**: Playwright renders every route in `ar-EG` and `he-IL`; screenshots checked for direction, mirroring, bidi.
- **Performance**: k6 on bundle CDN and locale switch; SLOs enforced.
- **Localization**: pseudo-localization run (`en-XA` accented + expanded) to catch hardcoded strings and layout breakage.
- **Security**: pgTAP RLS matrix; XXE corpus for XLIFF import; oversized/malformed uploads.
- **Regression**: `Intl` output snapshots per (locale, formatter, sample); tz snapshot version pinned in CI.

CI gates:
- Missing-key scan on staging fails PR if new hardcoded strings detected.
- Pseudo-loc render passes without layout overflow (10% width tolerance).
- Bundle payload budget enforced.

---

## 19. Scalability

- **Hundreds of languages**: catalog design supports any BCP 47 tag; per-tenant subset enabled.
- **Millions of translation keys**: partition `translation_values` and `translation_versions` by `namespace_id` range; bundle publish parallelized per namespace.
- **Enterprise customers**: tenant-scoped overrides; tenant bundles cached separately; shared bundle used when tenant has no overrides.
- **Multi-tenant**: RLS + tenant GUC; CDN paths carry tenant hash when applicable.
- **Global regions**: CDN distributes bundles; regional Postgres read replicas for editor traffic.
- **Horizontal scaling**: bundle compiler runs as job workers; publish is a queued task.
- **Distributed translation services**: post-2027 extract Bundle Compiler + Translation Store into dedicated Translation Management Service (gRPC).
- **Microservices migration**: current module boundary maps 1:1 to a future service; frontend hooks remain unchanged (URL-based bundle contract).

---

## 20. Common Anti-Patterns

| Anti-pattern | Why it hurts | Mitigation |
|---|---|---|
| Hardcoded strings | Non-localizable; breaks contracts | Missing-key scanner in CI; ESLint rule; pseudo-loc gate |
| No fallback chain | Blank UI in production; poor UX | Deterministic fallback chain, per tenant, documented |
| Poor namespace organization | Huge bundles; slow first paint | Bounded namespace size (≤ 300 keys); route-based split |
| Ignoring RTL | Broken layouts for MENA/HE tenants | Logical CSS properties enforced; Playwright RTL suite |
| No translation versioning | Cannot rollback; blind incident response | Immutable `translation_versions` per publish |
| Weak variable validation | Placeholder leaks / crashes at runtime | Variable coverage check; ICU parser rejects malformed input |
| Poor locale handling | `en_us` vs `en-US`; matcher gaps | BCP 47 canonicalization; CLDR matcher |
| Ignoring regional formatting | Wrong dates, currencies, plurals | `Intl.*` + CLDR; never hand-rolled rules |
| String concatenation for grammar | Untranslatable; breaks in agglutinative languages | ICU MessageFormat with select/plural |
| Rendering raw HTML from translations | Stored XSS surface | `<Trans>` with component slots; sanitizer for any HTML variant |

---

## 21. Enterprise Best Practices

- **Internationalization**: never treat i18n as an afterthought; new features ship with keys, source strings, and namespace assignment.
- **Localization**: CLDR + Intl for every format; no custom formatters.
- **Translation governance**: category owners, approval matrix per namespace, quarterly coverage review per enterprise tenant.
- **Performance**: content-hashed immutable bundles; edge delivery; per-route namespace splitting.
- **Security**: hardened import parsers; permission-gated publish; hash-chained audit.
- **Scalability**: bundle compiler as queue worker; ready for extraction.
- **Maintainability**: keys stable, deprecated with successor, drift-checked in CI.
- **Developer experience**: `useT` with generated types; pseudo-loc dev mode; missing-key overlay.
- **Operational excellence**: publish is atomic and rollback-safe; canary publish per tenant subset; runbooks per event.

---

## 22. Implementation Roadmap

### Phase 1 | Foundation (Weeks 1-3)
- Objectives: catalog (languages, regions, locales, currencies, tz), source-locale key ingestion, `useT`, ICU parser, one enabled locale (`en-US`).
- Deliverables: `languages`, `regions`, `locales`, `translation_namespaces`, `translation_keys`, `translation_values`, `translation_bundles`; `<I18nProvider>`; bundle CDN pipeline.
- Dependencies: RBAC (02), Site Settings (00bc), Multi-tenant (16).
- Priority: P0. Complexity: M.
- Validation: source keys ship; bundle hash stable; `t()` type-safe; missing-key overlay works in dev.

### Phase 2 | Multi-locale + formatters (Weeks 4-6)
- Objectives: add 3+ locales including one RTL, formatters (`useFormat`), CLDR plural coverage validator, per-tenant enabled locales.
- Deliverables: `tenant_locales`, formatters wrapper, RTL toggling, pseudo-loc mode, Playwright RTL suite.
- Dependencies: Phase 1.
- Priority: P0. Complexity: M.
- Validation: RTL routes render; formatters pass snapshot tests; pseudo-loc gate green.

### Phase 3 | Translator workflow (Weeks 7-9)
- Objectives: in-app editor, draft/review/approve/publish, versioning, rollback, missing-key reporting.
- Deliverables: `/admin/i18n`, `translation_versions`, `missing_key_reports`, workflow state machine.
- Dependencies: Phase 2.
- Priority: P1. Complexity: M-H.
- Validation: two-person approval on legal ns; rollback deterministic; missing keys captured.

### Phase 4 | Import/export + governance (Weeks 10-12)
- Objectives: XLIFF/JSON/CSV/PO adapters, hardened parsers, signed exports, coverage dashboards.
- Deliverables: import-export service, TMS-compatible XLIFF, coverage report generator.
- Dependencies: Phase 3.
- Priority: P1. Complexity: M.
- Validation: XLIFF round-trips through 3+ TMS vendors; XXE corpus rejected.

### Phase 5 | Scale + continuous localization (Weeks 13-16)
- Objectives: bundle compiler queue, CDN warm per region, translator SLAs, integration with external TMS via Integrations module.
- Deliverables: worker pool, TMS adapter (Crowdin/Lokalise/Phrase), canary publish.
- Dependencies: Phase 4, Observability (17), Integrations (00az).
- Priority: P2. Complexity: H.
- Validation: 10k RPS bundle traffic under SLO; TMS end-to-end delivery.

### Phase 6 | AI-assisted localization + TMS extraction (2027+)
- Objectives: MT suggestions with post-edit UI, glossary QA, dedicated Translation Management Service.
- Deliverables: AI adapter (bounded by cost caps), glossary store, TMS gRPC service, sidecar.
- Priority: P3. Complexity: H.
- Validation: MT suggestion accuracy tracked; cutover to TMS zero-downtime.

---

## 23. Future Readiness

- **AI-assisted translation**: adapter in Integrations Platform (00az); provider-agnostic (OpenAI, Google, DeepL); cost-capped per tenant.
- **Translation memory**: segment store with fuzzy match (trigram + embedding); inline suggestion in editor.
- **Continuous localization**: PR opens → keys diff → auto-push to TMS → translations returned → auto-publish to staging.
- **Visual translation editor**: overlay on live app for translator to click and edit in context.
- **Multi-region deployments**: bundles regionalized when residency requires; edge routing by region.
- **Cross-platform localization**: bundle emitters for iOS `.strings`, Android XML, Flutter `.arb` from the same ICU source.
- **Automated QA**: glossary adherence, do-not-translate, placeholder mismatch, length caps, forbidden terms.
- **Voice localization**: TTS voice/locale pairing metadata for AI Platform TTS/STT features.
- **Regional compliance**: GDPR (EU), LGPD (BR), PIPL (CN) locale-scoped consent/text; regulatory namespace category with stricter approvals.
- **Enterprise TMS integration**: OpenAPI-based TMS connector spec; certified integrations catalog.

---

### Appendix A | Design decision justifications

- **ICU MessageFormat 2 as wire format**: industry-standard, tool-agnostic, TMS-friendly; supports plural/select/gender natively; round-trips to XLIFF.
- **CLDR + `Intl.*` for all formatting**: correctness by construction across languages; browser-native; zero maintenance of format rules.
- **BCP 47 canonicalization + CLDR matcher**: eliminates locale-tag drift and gives best-match resolution industry-standard behavior.
- **Content-hashed immutable bundles on CDN**: eliminates cache invalidation problems; near-100% edge hit ratio; safe for aggressive caching.
- **Namespace-scoped bundles**: bounded payloads; per-route lazy load; better cache locality.
- **Server-side variable coverage check**: prevents translator-side errors from crashing UI; enforces contract.
- **Hardened XML/XLIFF parser**: XXE and billion-laughs are common attacks against import surfaces; mandatory hardening.
- **Tenant overrides layered above shared bundles**: majority of tenants share strings; overrides only shipped when present, minimizing bundle count and cost.
- **Two-person approval for legal/emails**: contractual and compliance risk; matches Site Settings governance for high-risk categories.
- **Pseudo-localization in CI**: catches hardcoded strings and layout overflow before shipping to real locales; cheap and reliable.
