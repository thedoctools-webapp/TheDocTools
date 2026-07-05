# 16. Multi-tenant / White-label

## 1. Purpose & scope
Serve multiple tenants (enterprise customers) from one deployment with isolated data access, custom domains, per-tenant themes, and per-tenant SSO. Every workspace belongs to exactly one tenant (default tenant `doctools` for self-serve users).

## 2. Non-goals
- Per-tenant database (single Postgres, isolation via RLS + tenant_id).
- Per-tenant deployment (single Vite build).

## 3. Domain model
```
tenants 1──N workspaces
tenants 1──N tenant_domains (verified via TXT)
tenants 1──1 tenant_themes
tenants 1──N sso_configurations
```
Invariants:
- `workspaces.tenant_id NOT NULL` (default tenant for self-serve).
- Every user request resolves a `current_tenant_id` from host + membership.
- Cross-tenant reads forbidden by RLS (`tenant_id = current_setting('app.tenant_id')::uuid`).

## 4. Data model
- `tenants(id, slug UNIQUE, name, status ENUM(active,suspended), plan text, created_at)`.
- `tenant_domains(id, tenant_id, domain UNIQUE, verify_token, verified_at, ssl_status)`.
- `tenant_themes(tenant_id PK, primary_color, accent_color, logo_url, favicon_url, ...)`.
- `sso_configurations(id, tenant_id, provider ENUM(saml,oidc), metadata_url, entity_id, acs_url, domains text[], enforce bool)`.

Add `tenant_id uuid NOT NULL REFERENCES tenants` to all data-owning tables during migration; backfill to default tenant.

## 5. RLS & authorization
- Every tenant-scoped table gets policy `USING (tenant_id = current_setting('app.tenant_id', true)::uuid)`.
- Session initializer edge function sets GUC `app.tenant_id` from resolved host or user membership. In PostgREST, uses `request.jwt.claim.tenant_id` claim injected during login.
- Tenant admin (`tenant.admin` slug) manages tenant settings; super_admin can cross tenants.

## 6. API surface
- `POST /tenants` (super_admin) create.
- `POST /tenants/:id/domains { domain }` — returns TXT verification token `doctools-verify={token}`.
- Background verifier polls DNS, marks verified.
- `POST /tenants/:id/theme` upsert.
- `POST /tenants/:id/sso` — configure SAML (module 1).

## 7. State & caching
Tenant + theme resolved once per host on server (edge middleware) and injected as `<meta>` tags + CSS custom properties. Client hydrates `TenantProvider`.

## 8. UX surfaces
- `/admin/enterprise` — tenants, domains, branding, SSO, quotes (already built).
- Public: custom host serves same app with themed shell.
- Login: SSO discovery by email domain (`workEmail → tenant → provider`).

## 9. Background jobs
- `domain_verifier` (every 5 min): DNS TXT lookup, updates `verified_at`.
- `cert_issuer`: request Let's Encrypt via hosting provider API; retry with backoff.
- Weekly `orphan_domain_cleanup`: unverified > 14 days flagged for removal.

## 10. Observability
- `tenant.request{tenant_id}` counter.
- `tenant.domain.verify{status}` counter.
- `tenant.sso.login{provider,status}`.
- Alert: cert issuance failing repeatedly for a tenant.

## 11. Security & privacy
- CSP scoped per tenant to prevent theme URL abuse.
- Domain fronting mitigation: validate `Host` header against allow-listed domains before serving app.
- SSO enforce mode: with `enforce=true`, password login rejected for users in tenant's domain list.
- Data export per tenant on offboarding (GDPR-ready).

## 12. Performance & scale
- Tenant resolution < 5 ms (Redis cache of host → tenant).
- CSS custom properties injection; no per-tenant CSS bundle.

## 13. Failure modes
| Failure | Mitigation |
|---|---|
| Host header spoof | strict allow-list check |
| Missing tenant_id | fail closed to default tenant with alert |
| SSO IdP outage | fallback allowed only if `enforce=false` |

## 14. Testing
- Multi-tenant RLS matrix in pgTAP.
- E2E per custom host via Playwright with `--host-rules`.

## 15. Rollout & migration
Add `tenant_id` column non-null with default tenant; backfill; then drop default and enforce. Sequence critical to avoid downtime; use `ADD COLUMN ... NULL` → backfill → `SET NOT NULL`.

## 16. Cost model
Certs free (Let's Encrypt). Custom domains fee bundled in enterprise plan.

## 17. Open questions
- Data residency (EU-only tenant on EU Postgres replica) — schedule for post-SOC 2.
- SCIM provisioning — planned Q4.
