# Branding & White-Label Platform Architecture

Owner: Principal Platform Architecture
Audience: Senior engineers, design systems, platform, SRE, security
Horizon: 2026 → 2030
Stack: React 18 + Vite 5 + TypeScript 5 + Tailwind v3 (frontend) | Lovable Cloud (Supabase Postgres 15, Storage, Edge Functions on Deno) | Future: multi-region CDN, dedicated Theme Service

Companion modules: [02-rbac.md](./02-rbac.md), [05-files.md](./05-files.md), [10-admin.md](./10-admin.md), [11-audit.md](./11-audit.md), [12-settings-flags.md](./12-settings-flags.md), [16-multitenant.md](./16-multitenant.md), [00ar-media-library.md](./00ar-media-library.md), [00as-storage-management.md](./00as-storage-management.md), [00bc-site-settings.md](./00bc-site-settings.md).

---

## 1. Branding Platform Overview

### 1.1 Purpose
The Branding platform owns every visible identity signal of the SaaS product | logos, colors, typography, iconography, themes, email chrome, login pages, and custom domains | delivered from a single source of truth to every surface (dashboard, marketing, transactional email, PDF exports, embeds) with tenant isolation and runtime hot-swap.

### 1.2 Business goals
- Enable enterprise tenants to deploy fully white-labeled instances (their domain, logo, palette, emails) with no code changes.
- Ship product-wide visual updates from a design system without a redeploy.
- Sell branding as a paid tier (Pro: logo + palette; Business: typography + emails; Enterprise: white-label + custom domain).
- Meet WCAG 2.2 AA contrast requirements automatically for every tenant theme.

### 1.3 Technical goals
- Design-token single source of truth (W3C Design Tokens spec) consumed by CSS variables, email templates, PDF pipeline, and native mobile (future).
- Zero flash of unstyled brand (FOUB): theme resolved before first paint via edge middleware.
- Sub-50 ms edge asset delivery globally; sub-1 ms token resolution in-browser.
- Deterministic precedence: platform default → environment → tenant → workspace → user preference.
- All mutations audited and versioned; one-click rollback.

### 1.4 Responsibilities
- Own the brand registry, theme engine, token compiler, and asset pipeline.
- Own custom domain verification handshake with Multi-tenant module (delegates DNS/SSL to hosting).
- Provide React hooks (`useBrand`, `useTheme`), SSR/edge middleware, and email-render helpers.
- Emit CloudEvents on every mutation for cache invalidation and downstream consumers.

### 1.5 Module boundaries (non-goals)
- Not a file storage system | uses Media Library (00ar) and Storage (00as) for raw asset persistence.
- Not a DNS/SSL provider | delegates to the hosting platform via Multi-tenant module (16).
- Not a design tool | consumes tokens; Figma sync is a future adapter, not owned here.
- Not a CMS | copy and marketing content live in module 04.

### 1.6 Integration strategy
- Publishes `com.doctools.branding.v1.*` CloudEvents for cache invalidation, webhooks, and analytics.
- Registers brand-scoped Site Settings under `branding.*` (module 00bc) as the typed projection surface.
- Exposes an SSR middleware that resolves brand from host header before React mounts.

---

## 2. Branding Domain Model

```
brands 1──N brand_profiles (per environment)
brand_profiles 1──N brand_themes (light, dark, high-contrast, custom)
brand_themes 1──N theme_variants (breakpoint / density variations)
brand_themes 1──1 color_palettes
brand_themes 1──1 typography_configs
brands 1──N brand_assets (logo, favicon, illustration, icon-set)
brands 1──1 email_brand
brands 1──N custom_domains
brands 1──1 white_label_configuration
brands 1──N brand_versions (immutable snapshots)
design_tokens (global registry) ── referenced by every theme
audit_records (hash-chained)
```

### 2.1 Entities and responsibilities

| Entity | Responsibility |
|---|---|
| `Brand` | Root aggregate per tenant; owns identity, plan-gated feature flags, status |
| `BrandProfile` | Environment-scoped variant (prod vs staging) of a brand |
| `BrandTheme` | Named theme (`light`, `dark`, `hc`, custom); holds token overrides |
| `ThemeVariant` | Optional axis (density, breakpoint, motion) applied on top of theme |
| `ColorPalette` | Semantic slots (primary, accent, surface, danger) + generated ramps (50-950) |
| `Typography` | Font families, weights, scale (per WCAG line-height and letter-spacing) |
| `Logo` | Multiple representations: full, mark, monochrome, on-dark, on-light |
| `Favicon` | Multi-resolution PNG + SVG + Apple touch + Android manifest |
| `BrandAsset` | Generic asset (illustration, hero, OG image); typed by `role` |
| `DesignToken` | W3C token: `{ $type, $value, $description, $extensions }` |
| `IconSet` | Named collection with SVG sprites and metadata |
| `EmailBrand` | Header/footer partials, colors, from-name, reply-to, unsubscribe layout |
| `CustomDomain` | Host, verification token, DNS status, cert status, primary flag |
| `WhiteLabelConfiguration` | Feature toggles: hide Lovable badge, custom nav, custom login copy |
| `BrandVersion` | Immutable snapshot of full brand + all tokens + asset handles |
| `AuditRecord` | Hash-chained mutation log (actor, before, after, reason) |

Invariants:
- Every color slot must resolve to a computed contrast ratio meeting WCAG AA (or explicit waiver).
- Every logo has a `light` and `dark` variant, or one that passes both (checked at upload).
- Custom domain can be `primary` for exactly one host per brand.
- Design tokens are addressed by dot-namespace paths (`color.brand.primary.500`), never renamed.

---

## 3. Branding Hierarchy

Precedence, highest wins:

```
6. User theme preference   (whitelisted: mode, density; future)
5. Workspace branding      (rare; enterprise sub-brands)
4. Organization branding   (tenant admin)
3. Environment branding    (prod vs staging vs preview)
2. Platform branding       (product owner)
1. Design-system baseline  (code-declared tokens, immutable defaults)
```

### 3.1 Inheritance
- Missing tokens inherit from the layer below; `null` re-inherits, `undefined` is invalid.
- Themes are additive: a tenant `light` theme starts from platform `light` and overrides slots.
- White-label features gated by plan: unavailable slots are hidden, not silently ignored.

### 3.2 Fallback rules
- Missing logo → generated wordmark from `brand.name` in `typography.display`.
- Missing favicon → auto-generated from logo mark on solid `color.brand.primary.500`.
- Missing OG image → composed from logo + tagline on branded surface.
- Missing dark variant → contrast-inverted derivative with warning banner in admin.

---

## 4. Branding Features

| Feature | Scope | Plan gate |
|---|---|---|
| Logos (multi-variant) | All | Pro+ |
| Favicons | All | Pro+ |
| Brand colors (semantic slots + ramps) | All | Pro+ |
| Typography (font families + scale) | All | Business+ |
| Light theme | All | Pro+ |
| Dark theme | All | Pro+ |
| Custom themes (named) | All | Enterprise |
| Design tokens (direct edit) | All | Enterprise |
| Icons (custom icon set) | All | Enterprise |
| Illustrations | All | Business+ |
| Custom CSS (controlled) | Sandboxed CSS custom properties only | Enterprise + review |
| Email branding | All | Business+ |
| Login branding | Custom domain surfaces | Enterprise |
| Dashboard branding | Chrome, sidebar, empty states | Business+ |
| Marketing branding | Public pages (via CMS) | Enterprise |

Custom CSS is intentionally constrained: the platform accepts a manifest of custom-property overrides, not arbitrary CSS text. This preserves CSP integrity and prevents style-injection attacks.

---

## 5. White-Label Platform

- **Custom domains**: TXT-verified, SSL auto-provisioned; primary + aliases; per-domain theme override allowed.
- **Custom login pages**: brand logo, background, copy, provider order; SSO discovery by email domain (module 01).
- **Custom emails**: header, footer, from-name, reply-to, unsubscribe layout; template variables reference brand tokens.
- **Custom navigation**: reorder/hide top-level modules per plan feature-flag matrix.
- **Organization branding**: applied by host or by session tenant; multiple tenants may share a physical deploy.
- **Custom metadata**: title template, meta description, keywords, structured data organization block.
- **SEO branding**: per-domain sitemap, robots, canonical rewriting.
- **Organization assets**: OG images, PDF letterhead, invoice logo, exported report chrome.

Lovable badge visibility is a plan-gated toggle; disabling it requires the Enterprise plan flag `whitelabel.hide_platform_badge`.

---

## 6. Theme Engine

- **Runtime switching**: `useTheme()` sets a `data-theme` attribute and rewrites `--*` custom properties; no reload.
- **Validation**: every theme run through a validator that computes contrast ratios, ensures required slots exist, and rejects invalid token types.
- **Preview**: `POST /themes/preview` returns a signed short-lived token that lets the admin render the app under the draft theme without publishing.
- **Versioning**: every publish creates a `brand_version` snapshot including all resolved tokens and asset handles.
- **Rollback**: publish a prior version; state is deterministic, side-effect-free.
- **Accessibility validation**: WCAG 2.2 AA contrast enforced; AAA optional. Motion-reduce, focus-visible tokens mandatory.
- **Dark mode**: first-class theme, not a derivation; token pairing enforced.
- **High-contrast mode**: automatic derivation with manual override capability.
- **Responsive themes**: theme variants may swap tokens by breakpoint (density, type scale).

### 6.1 Token pipeline
Design tokens are the single source of truth. The compiler emits:
1. CSS custom properties (browser runtime).
2. Tailwind config extension (build-time).
3. JSON for email template rendering.
4. JSON for PDF pipeline.
5. iOS/Android artifacts (future).

Compilation is deterministic and cacheable; input hash → output hash.

---

## 7. Asset Management

- **Upload**: signed uploads to Supabase Storage bucket `brand-assets` (private); post-upload edge function validates.
- **Logo upload**: SVG preferred; PNG accepted at ≥ 2x. Multi-variant capture in one flow.
- **Favicon**: auto-generated multi-resolution pack (16, 32, 180 Apple, 192/512 Android, SVG).
- **SVG support**: SVGO-sanitized (no script tags, no external refs, no foreign namespaces).
- **Image optimization**: automatic AVIF + WebP + fallback PNG at multiple widths.
- **Version history**: each upload creates an immutable asset handle; brand references a specific version.
- **CDN distribution**: served through Lovable Assets CDN with immutable URLs and aggressive caching.
- **Cache invalidation**: not needed for asset URLs (immutable); only the pointer inside the brand changes and is invalidated via CloudEvent.
- **Asset compression**: pngquant/svgo/mozjpeg in pipeline; target payload budgets per asset role.

Asset roles carry payload budgets, enforced at upload:
| Role | Max source | Target payload |
|---|---|---|
| logo (SVG) | 100 KB | ≤ 8 KB inlined |
| logo (PNG) | 2 MB | ≤ 40 KB per width |
| favicon | 500 KB | ≤ 10 KB per variant |
| OG image | 5 MB | ≤ 200 KB WebP |
| illustration | 8 MB | ≤ 350 KB WebP |

---

## 8. Relationships

- **Site Settings (00bc)**: branding lives under `branding.*` category; approvals, versioning, and hierarchy reuse the settings platform.
- **Users**: actor identity for mutations; user theme preferences (future).
- **Organizations**: tenant scope on every brand; one brand per tenant.
- **Dashboard (10)**: `/admin/branding/*` shell for editors; live preview panel.
- **Authentication (01)**: brand applied to login/signup pages via SSR resolver.
- **Media Library (00ar)** / **Storage (00as)**: primary source of raw asset bytes; brand references handles.
- **Notifications (08)**: email rendering pulls brand + tokens per tenant.
- **Analytics (06)**: tracks theme adoption, dark-mode ratio, custom-domain traffic.
- **Administration (10)**: brand governance dashboards.
- **Future AI Platform**: brand-aware asset generation (logo suggestions, palette from image).

---

## 9. REST API Architecture

Base: `/api/v1/brands`. All routes require JWT + RBAC.

| Method | Path | Purpose | Permission |
|---|---|---|---|
| GET | `/current` | Resolve brand for the caller's tenant/host | authenticated |
| GET | `/:brandId` | Read a specific brand | `branding.read` |
| PATCH | `/:brandId` | Update brand metadata | `branding.write` |
| POST | `/:brandId/themes` | Create a theme | `branding.write` |
| PATCH | `/:brandId/themes/:themeId` | Update theme tokens | `branding.write` |
| POST | `/:brandId/themes/:themeId/preview` | Generate signed preview token | `branding.write` |
| POST | `/:brandId/themes/:themeId/publish` | Publish theme (creates version) | `branding.approve` |
| POST | `/:brandId/versions/:versionId/rollback` | Rollback to version | `branding.approve` |
| POST | `/:brandId/assets` | Upload asset (multipart) | `branding.write` |
| DELETE | `/:brandId/assets/:assetId` | Retire asset (asset itself immutable) | `branding.write` |
| POST | `/:brandId/domains` | Add custom domain | `branding.domains.write` |
| POST | `/:brandId/domains/:domainId/verify` | Trigger verification poll | `branding.domains.write` |
| DELETE | `/:brandId/domains/:domainId` | Remove domain | `branding.domains.write` |
| POST | `/:brandId/validate` | Dry-run validate a payload | `branding.write` |
| GET | `/:brandId/export?format=json|zip` | Signed export (tokens + assets manifest) | `branding.export` |
| POST | `/:brandId/import` | Import bundle (dry-run first) | `branding.import` |

Idempotency: mutating routes accept `Idempotency-Key`. Uploads accept resumable protocol (TUS) for large files.

---

## 10. Database Design

All in `public`; every `CREATE TABLE` ships with GRANT + RLS + POLICY.

```sql
brands (id, tenant_id UNIQUE, name, status ENUM(active, suspended, archived),
        plan_tier, current_version_id, created_at, updated_at)
brand_profiles (id, brand_id FK, environment, theme_default text, updated_at,
                UNIQUE(brand_id, environment))
brand_themes (id, brand_id FK, key text, mode ENUM(light,dark,hc,custom),
              tokens jsonb, is_published bool, published_at,
              UNIQUE(brand_id, key))
theme_variants (id, theme_id FK, axis text, key text, tokens jsonb,
                UNIQUE(theme_id, axis, key))
color_palettes (id, theme_id FK, slots jsonb, ramps jsonb)
typography_configs (id, theme_id FK, families jsonb, scale jsonb, weights jsonb)
design_tokens (id, brand_id FK NULL, path text, type text, value jsonb,
               description text, source ENUM(platform,tenant),
               UNIQUE(brand_id, path))
brand_assets (id, brand_id FK, role text, variant text, mime text,
              width int, height int, byte_size int, storage_key text,
              cdn_url text, checksum text, created_at,
              UNIQUE(brand_id, role, variant, checksum))
icon_sets (id, brand_id FK, name text, manifest jsonb, sprite_url text)
email_brand (brand_id PK FK, header_html text, footer_html text,
             from_name text, reply_to text, tokens jsonb)
custom_domains (id, brand_id FK, host text UNIQUE, verify_token text,
                dns_status ENUM(pending,verifying,verified,failed,offline),
                ssl_status ENUM(pending,active,failed),
                is_primary bool, verified_at, created_at)
white_label_configurations (brand_id PK FK, hide_platform_badge bool,
                            nav_config jsonb, login_config jsonb,
                            seo_config jsonb)
brand_versions (id, brand_id FK, snapshot jsonb, reason text,
                created_by, created_at, parent_version_id)
brand_audit_logs (id, brand_id FK, actor_id, action, before jsonb,
                  after jsonb, reason text, prev_hash text, hash text,
                  created_at)
```

Indexes: `brands(tenant_id)`, `brand_themes(brand_id, key)`, `design_tokens(brand_id, path)`, `brand_assets(brand_id, role)`, `custom_domains(host)`, GIN on `tokens` for slot queries.

RLS: everything filters by `brand_id ∈ (select id from brands where tenant_id = current_setting('app.tenant_id')::uuid)` and permission slug via `has_permission()`. `brand_versions` and `brand_audit_logs` are read-only from PostgREST; writes only via SECURITY DEFINER functions.

Grants (illustrative):
```sql
GRANT SELECT ON public.brands, public.brand_profiles, public.brand_themes,
                public.color_palettes, public.typography_configs,
                public.design_tokens, public.brand_assets, public.icon_sets,
                public.email_brand, public.white_label_configurations TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.brand_themes,
                public.design_tokens, public.brand_assets,
                public.email_brand, public.custom_domains,
                public.white_label_configurations TO authenticated;
GRANT ALL ON ALL TABLES IN SCHEMA public TO service_role;
```

---

## 11. Folder Structure

```
modules/
  branding/
    controllers/          Thin HTTP handlers per resource
      brand.controller.ts
      theme.controller.ts
      asset.controller.ts
      domain.controller.ts
      import-export.controller.ts
    services/             Use-case orchestration
      brand.service.ts
      theme-publisher.service.ts
      token-compiler.service.ts
      asset-pipeline.service.ts
      domain-verifier.service.ts
      preview.service.ts
      rollback.service.ts
    repositories/         Postgres access, no business logic
      brand.repo.ts
      theme.repo.ts
      token.repo.ts
      asset.repo.ts
      domain.repo.ts
      version.repo.ts
    entities/             Pure domain models
      brand.ts
      theme.ts
      token.ts
      asset.ts
      domain.ts
    dto/                  Zod schemas for wire types
      update-brand.dto.ts
      upload-asset.dto.ts
      publish-theme.dto.ts
    validators/           JSON Schema + WCAG contrast + SVG sanitizer
      contrast.validator.ts
      svg.sanitizer.ts
      token.schema.ts
    middleware/           Brand resolver (host→brand), RBAC gate
      resolve-brand.ts
      require-permission.ts
    themes/               Theme engine, variant matrix
      engine.ts
      variants.ts
      derivations.ts     (dark from light, hc from light, etc.)
    assets/               Optimizer pipeline (SVGO, sharp, favicon pack)
      pipeline.ts
      favicon-pack.ts
      image-optimizer.ts
    design-system/        Baseline tokens + compilers
      baseline.tokens.ts
      css-emitter.ts
      tailwind-emitter.ts
      email-emitter.ts
      pdf-emitter.ts
    domains/              DNS/SSL orchestration (delegates to hosting)
      verifier.ts
      status-poller.ts
    preview/              Signed preview token + iframe host
      signer.ts
      iframe-runtime.ts
    events/               CloudEvents producers/consumers
      publish.ts
      handlers/
    routes/
      index.ts
    config/
      defaults.ts
      seeds/
    tests/
      unit/  integration/  a11y/  visual/  load/
shared/                    Cross-module (logger, cache, cloudevents, cors)

app/ (frontend)
  branding/
    hooks/                useBrand, useTheme, useTokens
    components/           <BrandProvider>, <ThemeSwitcher>, <Logo>
    ssr/                  resolveBrandFromHost (edge middleware)
    generated/            compiled CSS + Tailwind extension per brand
```

Each backend directory has a single reason to change (Clean Architecture): controllers own transport; services orchestrate; repositories persist; entities enforce invariants; events integrate.

---

## 12. Validation Rules

- **Logos**: MIME allow-list (SVG, PNG, JPEG, WebP); SVGO sanitize; dimension bounds; both light/dark variants must pass background contrast.
- **Colors**: valid CSS color; parsed to sRGB; each semantic slot pair (`fg` on `bg`) must meet WCAG AA (4.5:1 text, 3:1 large).
- **Typography**: font family self-hosted or from allow-list (Google Fonts subset, Adobe Fonts registered kit); numeric scale monotonic; line-height ≥ 1.4 for body slots.
- **Design tokens**: W3C `$type`/`$value` shape; cyclic reference detection; unresolved aliases rejected.
- **Themes**: complete slot coverage (all required slots defined or inherited); at least one theme with `mode=light` and one with `mode=dark`.
- **Domains**: RFC-compliant host; not in denylist; not a public suffix; not already claimed by another brand.
- **CSS**: only registered custom-property overrides accepted; no raw CSS text; CSP-safe by construction.
- **Assets**: MIME + magic-byte sniff; virus scan (ClamAV in pipeline); dimension/size budgets per role.
- **Accessibility**: contrast, focus-visible presence, motion-reduce token defined, min tap-target 44x44 tokens.

---

## 13. Security

- **Brand permissions**: `branding.read`, `branding.write`, `branding.approve`, `branding.domains.write`, `branding.export`, `branding.import`; mapped to RBAC (module 02).
- **RBAC integration**: reuses `has_permission()`; category prefix aligns with Site Settings.
- **Asset protection**: private bucket; access via signed CDN URLs; brand-scoped path prefix.
- **Secure uploads**: signed direct-to-Storage URLs; edge validator post-upload (MIME + size + sniff + scan); SVGO sanitizer for SVG.
- **Domain verification**: TXT record `doctools-verify={token}`; validated by background poller before SSL request.
- **Audit logging**: hash-chained via `brand_audit_logs`; every mutation captured with actor, IP, UA.
- **Organization isolation**: RLS + tenant GUC + brand_id filter; cross-tenant reads impossible via PostgREST.
- **OWASP**:
  - A03 injection: no dynamic SQL; SVG sanitization; CSS via property allow-list.
  - A05 misconfig: CSP per tenant; asset domain isolated (`brand-cdn.doctools.app`).
  - A08 software/data integrity: asset checksums stored; verified on serve.
  - A10 SSRF: URL-typed brand fields (webhooks, external CSS) blocked from private IP ranges.

---

## 14. Performance

- **CDN**: Lovable Assets CDN (Cloudflare R2) for immutable asset URLs; hit ratio target ≥ 99%.
- **Caching**: L1 in-proc LRU (60 s TTL) keyed by `(brand_id, epoch)`; L2 Redis (future) with pub/sub invalidation; L3 Postgres.
- **Image optimization**: AVIF/WebP/PNG served via `<picture>`; responsive `srcset` per role.
- **Asset compression**: pipeline enforces payload budgets; upload rejected if source cannot be optimized under budget.
- **Lazy loading**: non-critical brand assets (illustrations, OG images) lazy; logo and favicon eager.
- **Theme caching**: compiled CSS cached at edge, keyed by `(brand_id, theme_id, version)`.
- **Database indexing**: hot path is `resolve_brand(host)` and `get_tokens(brand_id)`; both single-index lookups.
- **Edge delivery**: brand resolution in edge middleware < 5 ms; theme CSS < 20 ms globally.

SLOs: brand resolve p99 < 10 ms edge; token read p99 < 1 ms in-browser; asset TTFB p95 < 50 ms globally.

---

## 15. Monitoring

Metrics:
- `branding_change_total{brand_id,category,result}`
- `theme_publish_total{brand_id,mode}`
- `theme_rollback_total{brand_id,reason}`
- `asset_upload_total{role,result}`
- `asset_optimize_duration_seconds` (histogram)
- `asset_cdn_hit_ratio`
- `custom_domain_verify_total{status}`
- `custom_domain_ssl_status{status}` (gauge)
- `brand_resolve_duration_seconds` (histogram)
- `wcag_violation_total{brand_id,slot}` (blocked at validation)

Alerts:
- Any SSL issuance failing repeatedly for a tenant.
- Rollback frequency > 3/hour globally.
- CDN hit ratio < 95% for 10 min.
- Asset upload failure rate > 5% for 15 min.
- Contrast violation attempts (blocked) unusually high for a tenant (misconfig).

Dashboards: publish velocity, domain health, asset weight per tenant, top rollback reasons.

---

## 16. Logging & Auditing

- **Brand logs**: structured JSON per mutation, `request_id` correlated.
- **Theme logs**: publish and rollback events with token diff summary.
- **Asset logs**: upload/optimize/serve stats; source vs optimized ratio.
- **Upload logs**: MIME, sniffed type, virus-scan verdict, actor, IP.
- **Security logs**: SVG sanitization events, domain claim attempts, blocked CSS.
- **Domain logs**: DNS state transitions, SSL issuance attempts, verification polls.
- **Audit logs**: hash-chained (module 11); tamper-evident.
- **Compliance logs**: quarterly signed digest per brand for enterprise auditors.

---

## 17. Event-Driven Architecture

CloudEvents 1.0 (`com.doctools.branding.v1.*`):

| Event | Producer | Consumers |
|---|---|---|
| `brand.updated` | brand.service | cache invalidator, webhooks, analytics |
| `theme.published` | theme-publisher | edge cache invalidator, email service, PDF service, analytics |
| `theme.rolled_back` | rollback.service | audit, notifications, on-call |
| `logo.uploaded` | asset-pipeline | favicon-pack generator, OG image regenerator |
| `asset.optimized` | asset-pipeline | brand CDN warmer, analytics |
| `domain.verified` | domain-verifier | SSL requester, tenant admin notifications |
| `domain.ssl_active` | domain-verifier | brand publisher (activate host), notifications |
| `brand.imported` | import-export | audit, admin dashboard |
| `brand.exported` | import-export | audit, compliance archive |
| `whitelabel.activated` | brand.service | billing (plan enforcement), analytics, sales-ops |

Delivery: at-least-once via internal bus (Postgres LISTEN/NOTIFY → NATS/Kafka post-2027). Consumers idempotent by `event.id`.

---

## 18. Integration Strategy

- **Site Settings (00bc)**: branding tokens are stored as settings with typed projections; approvals reuse settings workflow.
- **Users**: actor identity; future user theme preferences.
- **Organizations (16)**: tenant scope; custom domain tied to tenant; multi-domain per tenant supported.
- **Authentication (01)**: SSR brand resolver applied to login/signup surfaces.
- **Dashboard (10)**: `/admin/branding/*` shell; live-preview iframe.
- **Storage (00as)** / **Media Library (00ar)**: raw asset persistence and admin UI.
- **Notifications (08)**: email templates render with tenant brand tokens; from-name/reply-to per brand.
- **Analytics (06)**: theme adoption, dark-mode split, custom-domain traffic, asset weight.
- **Administration (10)**: brand governance, plan enforcement, white-label activation.
- **Future AI Platform**: palette-from-logo, logo suggestion, brand-consistent illustration generation.

---

## 19. Testing Strategy

- **Unit**: token compiler determinism; contrast validator; SVG sanitizer; theme derivations (dark from light, hc from light).
- **Integration**: upload → optimize → publish → CDN serve → cache invalidate; domain verify → SSL → activate.
- **Theme**: matrix of `(brand × theme × variant)` renders golden snapshots; diff on PR.
- **Asset**: pipeline round-trip per role; budget compliance.
- **Accessibility**: axe-core on rendered pages under every published theme; contrast property tests via fast-check.
- **Performance**: k6 load test on `resolve_brand` and asset CDN; brand cold-start ≤ target.
- **Security**: pgTAP RLS matrix; malicious SVG corpus; upload MIME sniff evasion; domain squat attempts.
- **Regression**: visual regression via Playwright screenshots per representative tenant + theme.

CI gate: token drift check (declared baseline vs DB) must be clean; a11y violations block merge.

---

## 20. Scalability

- **Assets**: CDN-fronted, immutable URLs → linear scale via edge; DB stores metadata only (O(10^7) rows).
- **Enterprise customers**: brand per tenant + O(10) themes each; DB sized for O(10^6) brands.
- **Multi-tenant**: RLS + tenant GUC + brand scope; per-tenant Redis namespace (future).
- **Global regions**: brand resolver at edge; asset CDN globally; theme CSS cached at edge.
- **CDN distribution**: immutable URLs allow infinite cache; only brand pointers invalidate on publish.
- **Horizontal scaling**: stateless services; asset pipeline scales via job queue workers.
- **White-label SaaS**: one codebase, N brands, host-based resolution; no per-tenant deploy.
- **Microservices migration**: token compiler and asset pipeline extract cleanly; brand-service boundary already defined.

---

## 21. Common Anti-Patterns

| Anti-pattern | Why it hurts | Mitigation |
|---|---|---|
| Hardcoded colors in components | Impossible to theme; breaks white-label | CSS custom properties from tokens; lint rejects raw hex |
| No design tokens | Inconsistent UI; duplicated values | W3C token registry as single source of truth |
| Weak theme validation | Invalid contrast, missing slots ship to prod | Server-side validator + a11y CI gate |
| Poor asset optimization | Slow page loads; bandwidth waste | Pipeline with payload budgets; upload rejected if over |
| No versioning | Cannot rollback; blind incident response | Immutable `brand_versions` per publish |
| No accessibility checks | Legal exposure (ADA, EN 301 549) | Contrast enforced at validation; axe in CI |
| No domain verification | Domain hijack, phishing risk | TXT verification before SSL; SSRF-safe fetch |
| Ignoring white-label architecture | Retrofit costs order of magnitude more | Brand resolver + host-based routing from day one |
| Uploading unsanitized SVG | Stored XSS via SVG script/foreignObject | SVGO sanitizer with strict allow-list |
| Mutating asset URLs | Cache poisoning, stale references | Immutable asset URLs; brand version pointers |

---

## 22. Enterprise Best Practices

- **Design systems**: token-first, W3C-compliant, multi-target compilation (CSS, Tailwind, email, PDF, mobile).
- **Brand governance**: category owners, approval workflow for publish, plan-gated features, quarterly brand review per enterprise tenant.
- **White-label architecture**: host-based resolution from edge; no per-tenant deploy; brand-scoped CSP.
- **Performance**: CDN + immutable URLs + edge resolution; SLOs enforced with alerts.
- **Security**: sanitize SVG, MIME sniff, SSRF-safe fetch, per-tenant CSP, hash-chained audit.
- **Scalability**: stateless services, job-queue for pipeline, ready for extraction into Theme Service.
- **Maintainability**: tokens never renamed, only deprecated; drift check in CI; typed projections over settings.
- **Developer experience**: `useBrand`/`useTheme` hooks, generated Tailwind config, live preview URLs.
- **Operational excellence**: canary theme publish, auto-rollback on visual regression threshold, runbooks per event.

---

## 23. Implementation Roadmap

### Phase 1 | Foundation (Weeks 1-3)
- Objectives: brand registry, baseline tokens, single theme (light), logo/favicon upload, admin read/write.
- Deliverables: `brands`, `brand_themes`, `brand_assets`, `design_tokens`; token compiler → CSS custom properties; `useBrand` hook.
- Dependencies: RBAC (02), Storage (00as), Tenants (16).
- Priority: P0. Complexity: M.
- Validation: brand resolves in edge middleware; logo renders per tenant; audit chain verifies.

### Phase 2 | Themes & versioning (Weeks 4-6)
- Objectives: dark theme, publish/rollback, WCAG validator, live preview, `brand_versions`.
- Deliverables: theme engine, contrast validator, preview signer, rollback endpoint.
- Dependencies: Phase 1; Site Settings (00bc).
- Priority: P0. Complexity: M.
- Validation: kill-switch propagation ≤ 5 s; publish blocked by AA violations; rollback deterministic.

### Phase 3 | Custom domains + email brand (Weeks 7-9)
- Objectives: TXT verification, SSL orchestration handshake, email brand tokens, per-tenant email chrome.
- Deliverables: `custom_domains`, domain verifier job, `email_brand` table, email template renderer.
- Dependencies: Phase 2, Multi-tenant (16), Notifications (08).
- Priority: P1. Complexity: M-H.
- Validation: end-to-end custom domain activation < 15 min p50; branded email renders per tenant.

### Phase 4 | Full white-label + asset pipeline (Weeks 10-12)
- Objectives: `white_label_configurations`, custom login, custom nav, asset pipeline (AVIF/WebP), favicon pack generator, OG image composer.
- Deliverables: white-label admin UI, asset-pipeline workers, plan enforcement.
- Dependencies: Phase 3, Billing (07).
- Priority: P1. Complexity: M.
- Validation: all payload budgets met; plan gates enforced server-side.

### Phase 5 | Scale & governance (Weeks 13-16)
- Objectives: Redis L2 cache, per-region CDN warm, visual regression CI, quarterly compliance digest.
- Deliverables: Redis integration, canary publish with auto-rollback, governance dashboard.
- Dependencies: Phase 4, Observability (17).
- Priority: P2. Complexity: H.
- Validation: SLOs met under 10k RPS; signed compliance report; canary rollback fires on synthetic regression.

### Phase 6 | Theme Service extraction & AI (2027+)
- Objectives: extract into dedicated Theme Service (gRPC) with sidecar cache; AI-generated brand suggestions; Figma sync.
- Deliverables: `theme-service` binary, sidecar library, Figma adapter, AI palette-from-logo endpoint.
- Priority: P3. Complexity: H.
- Validation: dual-write parity 30 days; cutover zero-downtime.

---

## 24. Future Readiness

- **Enterprise design system**: token registry already W3C-compliant; a Figma Tokens plugin adapter can round-trip.
- **Cross-platform themes**: token compiler adds iOS/Android emitters (Style Dictionary compatible).
- **AI-based brand generation**: palette-from-logo, logo suggestion, brand-consistent illustration; feeds into token compiler with human approval gate.
- **Automated accessibility audits**: nightly axe-core sweep across all published tenant themes; findings surface as change-requests.
- **Design token registry**: cross-tenant public registry (opt-in) for sharing/reusing systems.
- **Multi-brand deployments**: one tenant → many brands (e.g., agency serving multiple sub-brands from one workspace).
- **Dynamic theme engine**: rule-based theme selection (time-of-day, campaign, A/B).
- **Cross-region asset distribution**: multi-CDN with regional origin; latency-based routing.
- **White-label marketplace**: pre-built brand templates as installable bundles (integrates with Marketplace module 14).
- **Visual brand builder**: no-code brand editor with live preview, drag-and-drop token editing.

---

### Appendix A | Design decision justifications

- **W3C Design Tokens as source of truth**: vendor-neutral, multi-target compilation, forward-compatible with the industry direction (Figma, Style Dictionary, DTCG).
- **Semantic slots + generated ramps**: reduces the surface tenants must customize while producing complete palettes; avoids under-specified themes.
- **Immutable asset URLs on CDN**: eliminates cache invalidation as a problem; brand pointers change, URLs never do.
- **Custom CSS via property allow-list, not raw text**: preserves CSP integrity; makes CSP nonce/hash management tractable across tenants.
- **Brand resolver at edge middleware**: eliminates flash of default brand; adds < 5 ms overhead; required for SEO parity with per-domain deploys.
- **Contrast enforcement at validation, not at render**: fails fast, protects tenants from shipping inaccessible themes.
- **Host-based multi-tenancy with shared codebase**: matches Multi-tenant module strategy; keeps deploy pipeline simple.
- **W3C token addresses stable forever**: mirrors Site Settings key stability; ensures long-term compatibility with external design tools.
- **Hash-chained brand audit**: SOC 2 tamper evidence with negligible cost; matches audit patterns elsewhere in the platform.
