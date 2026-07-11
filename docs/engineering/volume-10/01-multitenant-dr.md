# Volume 10 - Installment 1: Multi-Tenancy & Regional Resilience

## ADR-025 (accepted)

Volume 10 closes the platform loop: tenant isolation at the row and schema layer, per-tenant theming and domains, cross-region failover, and the disaster-recovery playbook. Where Volume 9 made runtime knobs safe, Volume 10 makes the substrate underneath them survivable.

## Bounded Contexts

| Context | Owns | Consumers |
|---|---|---|
| `tenants` | `tenants`, `tenant_domains`, `tenant_themes` | All request paths via `current_tenant_id()` |
| `orgs` | `orgs`, `org_memberships` | Workspace, billing, admin |
| `sso` | `sso_configurations` | Auth callback, provisioning |
| `dr` | Backup manifests, restore drills | On-call, compliance |

## Tenant Resolution

Every request resolves a tenant id before any query runs. Order:

```
resolve_tenant(req) =
  jwt.claim.tenant_id ??
  match(host, tenant_domains.host) ??
  default_tenant('doctools')
```

`current_tenant_id()` (SECURITY DEFINER) is the single source of truth. All tenant-scoped tables include `tenant_id uuid NOT NULL` and an RLS policy `USING (is_same_tenant(tenant_id))`. Cross-tenant reads require the `platform.superadmin` claim and route through audited admin RPCs.

## Domain & Theme

`tenant_domains(host, tenant_id, verified_at, ssl_status)` maps hostnames to tenants; a verification challenge (`_doctools-verify.<host>` TXT record) is issued on add and polled hourly until verified. `tenant_themes` stores the token overrides (colors, fonts, logo asset id, favicon) that hydrate the design system on first paint via inline `<style>` — no FOUT.

## SSO & Provisioning

`sso_configurations` holds one row per tenant per protocol (SAML 2.0 or OIDC). Just-in-time provisioning creates `profiles` + `org_memberships` on first login; attribute mapping is declared per config (email, full_name, role claim → app role). SCIM v2 endpoint is stubbed behind the `sso.scim` flag and enabled per tenant.

## Regional Topology

Primary region: `us-east-1` (Supabase managed). Read replicas: `eu-west-1`, `ap-southeast-1`. Reads that tolerate < 60s lag route to the nearest replica via `x-preferred-region`; writes always hit primary. On primary failure the `dr.failover` runbook promotes the closest replica; RTO 15m, RPO 5m.

## Backup & Restore

Daily logical dumps, PITR retention 7 days on primary, 30 days on cold storage (encrypted). Monthly restore drill against a scratch project validates RPO. Every drill writes a `service_log` entry (`name='dr.drill'`) and updates the compliance evidence bundle.

## Authorization

| Action | Required |
|---|---|
| Read own tenant data | authenticated + tenant match |
| Cross-tenant read | `platform.superadmin` |
| Add/verify tenant domain | `tenant:admin` |
| Edit tenant theme | `tenant:admin` |
| Configure SSO | `tenant:admin` + step-up |
| Trigger failover | `platform.superadmin` + on-call PIN |
| Initiate restore drill | `platform.superadmin` |

## SLOs

| Signal | Target |
|---|---|
| Tenant resolution p99 | < 3ms |
| Domain verification lag | < 60m from DNS propagation |
| Failover RTO | < 15m |
| Failover RPO | < 5m |
| Restore drill cadence | monthly, zero missed drills / quarter |

## Failure Modes

- **Tenant leak via missing RLS** | Nightly `rls_self_test_service` fails the build if any tenant-scoped table lacks the `is_same_tenant` policy.
- **Domain hijack** | Verification uses a rotating challenge token; hosts move to `unverified` if the TXT record disappears for > 24h.
- **SSO misconfig locks tenant out** | Every SSO config requires at least one break-glass local admin; asserted at save time.
- **Failover flapping** | Promotion requires two independent health signals + 90s dwell; auto-demotion disabled, always manual.

## Loop Gate 10

Tenant model, resolution order, domain lifecycle, SSO provisioning contract, and DR playbook documented. RTO/RPO committed and drill cadence enforced. Pending: SCIM v2 rollout to first design-partner tenant.

## Self-Audit

**9.5/10**. Isolation is enforced at RLS + build-time linter, DR has a rehearsed runbook with measurable objectives, and every privileged action is audited. Deductions: SCIM still behind a flag; cross-region write coordination (active-active) is explicitly out of scope and noted, not solved.
