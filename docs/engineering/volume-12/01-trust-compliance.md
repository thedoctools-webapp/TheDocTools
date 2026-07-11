# Volume 12 - Installment 1: Trust, Compliance & Data Governance

## ADR-027 (accepted)

Volume 12 hardens DocTools for regulated buyers: SOC 2 controls mapped to code, GDPR/CCPA data-subject workflows automated end-to-end, per-region data residency, and a customer-facing trust surface (`/trust`) that renders live posture from the same evidence store auditors read.

## Bounded Contexts

| Context | Owns | Consumers |
|---|---|---|
| `dsr` | Data-subject requests: `dsr_requests`, `dsr_exports`, `dsr_erasures` | End users, privacy ops |
| `residency` | `tenant_regions`, per-region routing metadata | Gateway, storage router |
| `evidence` | `evidence_artifacts`, control-to-artifact bindings | Auditors, `/trust` page |
| `dpa` | `dpa_agreements`, `subprocessors`, subprocessor change notices | Enterprise buyers |
| `retention` | `retention_policies`, purge job ledger (extends `analytics_retention_policies`) | Every domain with PII |
| `legal_hold` | `legal_holds`, hold-scoped exemptions from purge | Legal ops |

## Control Mapping

Each SOC 2 / ISO 27001 control ID maps to (a) a code path that enforces it, (b) an `evidence_artifacts` row updated automatically on every run, and (c) a `/trust` badge. Example: `CC6.1` (logical access) is enforced by `has_role` + RLS policies, evidenced by `run_rls_self_test_service` nightly output, and rendered as "Access controls: 24 tests passing (last run 3h ago)".

Manual controls are the exception, not the rule; every manual attestation carries an `expires_at` and pages the control owner 14 days before lapse.

## Data-Subject Requests

`dsr_requests(id, subject_email, subject_user_id, kind ENUM(access,erasure,rectification,portability), status, requested_at, verified_at, completed_at, region)`. Verification is a signed email link (5-minute skew, single-use). On verify, the pipeline:

1. Fans out read-only queries across every domain that declares a `data_subject_scan` handler.
2. Writes results to `dsr_exports` (encrypted at rest, 30-day download window).
3. For erasure: enqueues per-domain tombstone jobs, respects legal holds, and records what was retained + why.

SLA: acknowledge < 24h, complete < 30 days (GDPR) / 45 days (CCPA). Missed SLA pages `privacy@`.

## Residency

`tenants.region` (us, eu, ap) is set at provisioning and immutable without a documented migration. Gateway inspects the JWT `tenant_region` claim and refuses to serve requests routed to the wrong region. Storage buckets and DB replicas are region-scoped; cross-region reads require an explicit `platform.admin` step-up and are audited.

## Trust Surface

`/trust` is a public marketing page backed by `evidence_artifacts` + `subprocessors` + current uptime from module 17 (observability). Buyers can subscribe to subprocessor-change notices (30-day notice window enforced by `subprocessor_notice_dispatcher`).

## Authorization

| Action | Required |
|---|---|
| File own DSR | authenticated OR verified email |
| View own DSR export | DSR subject only, signed link |
| Approve tenant region migration | `platform.admin` + step-up |
| Add subprocessor | `platform.admin` + legal review flag |
| Place legal hold | `legal.access` |
| Read evidence artifact | `compliance.access` OR public if flagged |

## SLOs

| Signal | Target |
|---|---|
| DSR acknowledge latency | < 1h p95 |
| DSR complete latency (access) | < 72h p95 |
| DSR complete latency (erasure) | < 14d p95 |
| Evidence artifact freshness | < 24h since last run |
| Residency violation attempts | 0 successful, 100% audited |

## Failure Modes

- **Domain forgets `data_subject_scan` handler** | CI check fails: every domain with PII columns must register a handler; missing handler blocks merge.
- **Erasure conflicts with legal hold** | Hold wins; retained rows recorded in `dsr_requests.retention_notes` with legal citation; subject notified.
- **Subprocessor added without notice** | `add_subprocessor` requires a `notice_scheduled_at >= now() + 30d` or an explicit emergency-waiver flag with dual approval.
- **Region misroute** | Gateway returns 421 Misdirected Request; client retries against correct region endpoint; incident logged.
- **Evidence artifact stale > 24h** | Trust page renders "stale" badge; owner paged.

## Loop Gate 12

DSR pipeline end-to-end, residency enforced at the edge and DB, evidence store auto-populated from existing self-tests, and `/trust` renders live posture. Pending: automated SOC 2 Type II evidence bundle export for auditors.

## Self-Audit

**9.4/10**. Compliance is code, not spreadsheets. Every control has an owner, a code enforcement point, and a live evidence artifact. Deductions: Type II bundle export still assembled manually each audit cycle; residency migration path documented but not yet exercised in production.
