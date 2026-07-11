# Volume 11 - Installment 1: Developer Platform & Extensibility

## ADR-026 (accepted)

Volume 11 opens the platform to third parties: public REST + MCP APIs, OAuth-scoped API keys, webhooks with delivery guarantees, and the marketplace where external developers publish listings. Everything a first-party surface can do, a third party can do with a scoped credential and a signed request.

## Bounded Contexts

| Context | Owns | Consumers |
|---|---|---|
| `api_keys` | `api_keys`, `api_scopes`, `api_request_logs` | External integrators |
| `webhooks` | `webhooks`, `webhook_deliveries` | Customer endpoints |
| `oauth_server` | `sso_configurations` (OIDC provider mode), authorization grants | Third-party apps |
| `marketplace` | `marketplace_listings`, `listing_versions`, `listing_installs`, `listing_reviews`, `developers`, `developer_applications`, `developer_payouts` | Developers, end users |
| `openapi` | `openapi_specs`, `/rest/v1/openapi.json` | SDK generators, docs |

## API Contract

Base path: `/rest/v1`. Auth: `Authorization: Bearer <key>` (scoped API key) or `Bearer <jwt>` (end-user session). Every endpoint declares scopes; the gateway enforces least-privilege by intersecting the caller's granted scopes with the endpoint's required scopes. Errors follow RFC 7807 (`type`, `title`, `status`, `detail`, `instance`, correlation id).

Versioning: URI-major (`/rest/v1`), header-minor (`X-API-Version: 2026-07-01`). Breaking changes require a new major and a 12-month deprecation window announced via `Sunset` + `Deprecation` headers.

## Rate Limits & Quotas

Per-key token bucket at the edge: default 60 req/min, 10 req/s burst. Enterprise keys negotiate higher. `429` responses include `Retry-After` and a `X-RateLimit-*` triplet. All hits are journaled to `api_request_logs` for billing/analytics; PII in bodies is scrubbed before write.

## Webhooks

`webhooks(id, url, secret, event_types[], workspace_id, enabled)`. Deliveries write `webhook_deliveries(webhook_id, event_id, status, attempts, response_status, response_body, next_retry_at)`. Signing: `X-Doctools-Signature: t=<unix>, v1=<hmac-sha256(secret, t + '.' + body)>`; 5-minute clock skew tolerance. Retries: 30s / 2m / 10m / 1h / 6h, then `dead_letter`. Customers replay from the developer console.

## OAuth Server

Third-party apps register via `developer_applications` (client_id, redirect_uris[], scopes[]). Authorization Code + PKCE only; no implicit, no ROPC. Access tokens are 1h JWTs bound to (client_id, user_id, scopes); refresh tokens rotate on use with reuse detection (module 01 semantics).

## Marketplace

`marketplace_listings` are the catalog. Each publish creates a `listing_versions` row (semver, changelog, manifest hash) that is immutable. `listing_installs` records per-workspace installs and their granted scopes. Reviews live in `listing_reviews` with the same moderation pipeline as forum posts. Revenue share: 80/20 dev/platform; monthly `developer_payouts` reconciled from `usage_records` and `invoices`.

## Authorization

| Action | Required |
|---|---|
| Create API key (self) | authenticated |
| Create API key with elevated scope | `apikey.elevated` (admin grants) |
| Register OAuth app | `developer.access` |
| Publish listing version | `developer.access` + application approved |
| Approve developer application | `platform.admin` |
| Trigger payout run | `platform.admin` + step-up |
| Read webhook delivery body | webhook owner or `admin.access` |

## SLOs

| Signal | Target |
|---|---|
| `/rest/v1/*` p95 latency | < 250ms |
| Webhook delivery p95 (first attempt) | < 30s from event emit |
| OAuth token endpoint p99 | < 150ms |
| Marketplace install success rate | > 99.5% |

## Failure Modes

- **Leaked API key** | Keys are stored hashed; rotation is one-click and instantly invalidates the old key across all edge nodes.
- **Webhook receiver down** | Backoff + dead-letter; owner is emailed after 3 consecutive failures.
- **Signature replay** | 5-minute window + idempotency key per delivery.
- **Malicious listing** | Static manifest scan + human review before `published`; kill-switch flag `marketplace.emergency_disable` unlists everything in seconds.
- **Scope creep on OAuth grant** | Consent screen shows every scope with a plain-language description; incremental auth for new scopes.

## Loop Gate 11

Public API contract, webhook signing + retry policy, OAuth server profile, and marketplace lifecycle documented. Scope model unifies API keys, OAuth grants, and internal permissions. Pending: SDK generators (TS + Python) auto-published from `openapi_specs` on each spec version.

## Self-Audit

**9.3/10**. Every third-party surface is scoped, signed, audited, and reversible. Deductions: SDK generation still manual; marketplace revenue reconciliation is monthly batch rather than streaming.
