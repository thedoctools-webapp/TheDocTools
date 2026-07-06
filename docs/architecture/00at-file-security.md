# File Security Architecture

Owner: Principal Security Architecture | CISO Office
Audience: Senior engineers, security engineers, SRE, compliance
Horizon: 2026 → 2030
Stack of record: Lovable (React 18 + Vite 5 + TypeScript 5) | Supabase (Postgres 15, Storage, Edge Functions on Deno, GoTrue Auth) | Future: Redis, Kubernetes queue workers, CDN, ClamAV, VirusTotal, AWS Macie, Cloudflare WAF

> Companion to modules 05 (Files), 00ar (Media Library), 00as (Storage Management). This module owns the **security kernel** that every file interaction on the platform must pass through. It is intentionally decoupled from storage backends, media semantics, and business logic.

---

## 1. File Security Overview

### 1.1 Purpose
Provide a single, mandatory security control plane for every file that enters, lives inside, moves through, or leaves the platform. No file operation bypasses this module.

### 1.2 Business goals
- Protect customer data and brand reputation from malware, ransomware, and data leakage incidents.
- Enable enterprise sales by satisfying SOC 2, ISO 27001, HIPAA, GDPR, and PCI DSS control requirements for data-at-rest and data-in-transit.
- Reduce time-to-remediation for security incidents to minutes.
- Unblock external file sharing without exposing the platform to legal or compliance risk.

### 1.3 Technical goals
- Zero-trust posture on every file operation (upload, read, share, download, delete).
- Deterministic, auditable decisions with a full evidence chain per file.
- Scale to billions of files and hundreds of millions of daily security decisions.
- Provider-agnostic: security posture unchanged when Storage swaps backends (Supabase → S3/R2/GCS).

### 1.4 Responsibilities
- Upload validation (size, MIME, magic bytes, extension, filename hygiene).
- Malware and threat scanning (sync fast-path + async deep-scan).
- Access control (RBAC + ABAC + tenant isolation + time-boxed tokens).
- Signed URL minting, verification, and revocation.
- Encryption policy enforcement (at-rest, in-transit, envelope, future CMK).
- File integrity (checksums, fingerprints, tamper detection, version pinning).
- Security audit trail (immutable, hash-chained per file).
- Threat telemetry and incident dispatch.

### 1.5 Module boundaries
| In scope | Out of scope (owner) |
|---|---|
| Deciding whether a file may be uploaded / read / shared | Storing bytes (Storage 00as) |
| Scanning bytes for malware | Rendering thumbnails or transforms (Media Library 00ar, Image Processing) |
| Minting signed URLs | Auth session issuance (01 Auth) |
| RBAC/ABAC evaluation on file operations | Role/permission catalog (02 RBAC, 00ag) |
| Emitting security events | Notification delivery (08 Notifications) |
| Compliance evidence generation | Compliance reporting UI (future Enterprise Compliance) |

### 1.6 Integration strategy
- **Inbound**: every Storage / Media Library / Image Processing / API mutation calls the File Security service before touching bytes.
- **Outbound**: publishes versioned domain events on a Postgres `security_events` outbox; consumed by Analytics, Admin, Notifications, and future AI/DLP.
- **Cross-module contract**: a `SecurityDecision { allow: bool, reason, obligations[], evidence_id }` object. Callers MUST honor obligations (e.g., "must re-scan before download").

---

## 2. Domain Model

```
SecureFile ── 1:N ── FileVersion ── 1:N ── IntegrityRecord
    │                                      
    ├── 1:1 ── SecurityClassification
    ├── 1:1 ── EncryptionPolicy (resolved from Bucket/Tenant/Global)
    ├── 1:N ── ThreatScan ── 1:1 ── MalwareReport (nullable)
    ├── 1:1 ── RiskScore (derived, recomputed on new signal)
    ├── 1:N ── AccessPolicy (owner, share, role, ABAC rules)
    ├── 1:N ── DownloadToken ── 1:1 ── SignedURL
    ├── 1:N ── SecurityEvent (append-only)
    └── 1:N ── AuditRecord (hash-chained per file_id)

SecurityPolicy (bucket/tenant/global scope) → resolved at decision time
CompliancePolicy (regulation → controls → obligations) → tags SecureFile
```

Entity responsibilities:

- **SecureFile** — logical security identity for a file; independent of physical storage rows. Immutable `id`; mutable `status` (`quarantined`, `clean`, `blocked`, `deleted`).
- **SecurityPolicy** — declarative rule set (allowed MIME, max size, scan depth, encryption class) resolved via `global → tenant → bucket → path` precedence.
- **AccessPolicy** — per-file ACL: owner, shared principals, role grants, ABAC predicates (`tenant_id = actor.tenant AND actor.clearance >= file.classification`).
- **SecurityClassification** — one of `public | internal | confidential | restricted | regulated_pii | regulated_phi | regulated_pci`. Drives encryption, retention, scan depth, DLP.
- **ThreatScan** — one execution of a scanner (Clam, VT, Macie, YARA, custom). Records engine, version, signatures, verdict, latency.
- **MalwareReport** — normalized finding (family, severity, CVSS-like score, remediation).
- **RiskScore** — 0-100 derived score from scans, sender reputation, classification, historical incidents. Feeds allow/deny decisions.
- **DownloadToken** — server-side record backing a **SignedURL**; carries `sub`, `file_id`, `version_id`, `scope`, `nbf/exp`, `max_uses`, `ip_cidr`, `ua_hash`, `revoked_at`.
- **SignedURL** — client-facing opaque URL; signature is HMAC over the token id + storage path + expiry using a rotated signing key.
- **EncryptionPolicy** — algorithm (AES-256-GCM), key scope (platform / tenant / customer-managed), DEK/KEK envelope config, rotation cadence.
- **IntegrityRecord** — `sha256`, `blake3`, size, chunk-tree root (for large files), signed by the ingest worker; verified on every read.
- **AuditRecord** — hash-chained (`prev_hash`, `row_hash`) actor-attributed event on a file; immutable, retention-tagged.
- **SecurityEvent** — outbox row consumed by downstream systems (typed domain event; see §18).
- **CompliancePolicy** — regulation → obligations mapping (e.g., HIPAA → `encryption=CMK, audit_retention=6y, cross_region=false`).

Invariants:
- A `SecureFile` cannot transition from `quarantined` → `clean` without at least one **clean** deep-scan record younger than the policy's `scan_max_age`.
- Every `FileVersion` MUST have exactly one `IntegrityRecord` before it becomes readable.
- `DownloadToken.exp - nbf <= policy.max_url_ttl` (default 15 min; hard cap 24 h).
- `AuditRecord` chain is per-`file_id`; breaking the chain triggers a P1 incident.

---

## 3. Threat Model

Modeled with STRIDE + LINDDUN; primary adversaries: external anonymous attacker, malicious tenant, compromised tenant user, insider, supply-chain scanner poisoning.

| Threat | Vector | Control(s) |
|---|---|---|
| Malware upload | User uploads infected binary/office doc | Magic-byte MIME check → sync ClamAV → async VirusTotal + YARA → quarantine on hit |
| Virus / trojan | Bundled installers, RATs | Multi-engine scan; blocklist executables in tenant policy unless explicitly allowed |
| Ransomware payload | Encrypted archives, macro loaders | Deny password-protected archives by default; macro-doc detection; behavioral heuristics on office XML |
| Executable smuggling | `.exe`, `.dll`, `.jar`, `.msi`, polyglot files | Blocklist extensions + magic-byte polyglot detector + executable-signature deny list |
| Malicious script | `.js`, `.svg` with `<script>`, HTML | SVG sanitizer (DOMPurify server-side), Content-Disposition `attachment`, `X-Content-Type-Options: nosniff` |
| Macro documents | XLSM, DOCM, PPTM | Extract via `unoconv`/OOXML parser, block on VBA presence unless policy allows |
| ZIP bomb | 42.zip style | Decompression guard: max ratio 100:1, max recursive depth 4, max output 5 GB, hard timeout |
| Path traversal | `../` in filename, unicode homoglyphs | Filename canonicalization, deny non-NFC, deny reserved names (`CON`, `.git`) |
| File tampering | Storage tier compromise | SHA-256 stored server-side; verified on every read via streaming hash |
| Content spoofing | Extension ≠ real type | Magic-byte authoritative; extension informational only |
| Unauthorized download | Guessed URLs, IDOR | Opaque token IDs (128-bit); every read goes through `SecurityDecision` |
| Hotlinking / URL leakage | Signed URL shared in public | Short TTL, single-use option, `ip_cidr` binding, `Referer`/origin binding for browser scope |
| Data leakage | Confidential file downloaded off-hours | DLP hooks (future Macie), risk scoring, watermarking for regulated classes |
| Supply-chain scanner poisoning | Compromised scanner signature update | Signed feed pinning, canary sample corpus verified before rollout |
| Insider access | Support engineer accessing tenant file | Break-glass workflow with dual approval + auto-audit + tenant notification |

Residual risk register maintained in `docs/security/file-security-risk-register.md`; reviewed quarterly.

---

## 4. Secure File Lifecycle

State machine (per `FileVersion`):

```text
                     ┌───────────────────────────────────────────────┐
                     ▼                                               │
INIT ─► PRESIGNED ─► UPLOADING ─► VALIDATING ─► SCAN_PENDING ─► CLEAN ─► READABLE
                          │            │              │            │
                          │            │              ├─► INFECTED ─► QUARANTINED
                          │            │              └─► SCAN_FAILED ─► RETRYABLE
                          │            └─► REJECTED (mime/size/magic)
                          └─► ABANDONED (client abort, TTL)

READABLE ─► ARCHIVED ─► PURGED (secure destruction)
READABLE ─► REVOKED   (access revoked, bytes retained)
QUARANTINED ─► RELEASED (admin override, dual approval, audit)
```

Stage responsibilities:

1. **Upload request** — client asks `POST /files/security/presign`; auth verified; policy resolved; presigned URL minted (short TTL, size-bound, content-type-bound).
2. **Authentication** — Supabase JWT verified; anonymous only if policy allows and scope is `public`.
3. **Authorization** — RBAC (`files.upload`) + ABAC (tenant, quota, classification cap).
4. **MIME validation** — declared `content-type` compared to allow-list.
5. **File signature validation** — first 4 KB read; libmagic + custom signatures determine true type; declared MIME must match.
6. **Malware scan** — sync fast-path (ClamAV, hash reputation) blocks obvious hits; async deep-scan (VT, YARA, sandbox) refines verdict. Status pipeline updates `SecureFile.status`.
7. **Metadata validation** — EXIF stripping option, filename hygiene, virus-of-metadata (e.g., malicious OOXML relationships).
8. **Storage** — bytes committed to Storage module only after `VALIDATING` passes and `SCAN_PENDING` is recorded.
9. **Encryption** — envelope encryption applied by Storage using DEK; DEK wrapped with tenant KEK (future CMK).
10. **Access** — every read passes `SecurityDecision.allow(file, actor, purpose)`.
11. **Download** — signed URL redeemed at edge; token TTL, IP, UA, referer bindings enforced; integrity re-verified.
12. **Audit** — every state transition appends to hash-chained `file_audit`.
13. **Archive** — cold-tier move; encryption re-wrapping if key rotated; integrity re-verified before archive.
14. **Deletion** — soft-delete + tombstone; hard-delete after retention window.
15. **Secure destruction** — crypto-shredding (destroy DEK) + storage-level object delete + audit anchor written to tamper-evident log.

Transitions are guarded by SECURITY DEFINER functions; no client SQL can move a file to `CLEAN` or `READABLE`.

---

## 5. Upload Security

- **Maximum file size** — resolved from policy chain; global hard cap (default 5 GB); per-tenant, per-bucket, per-classification overrides. Enforced at presign (rejecting oversize URLs) and at storage edge.
- **Allowed file types** — allow-list by MIME + magic; extensions are informational.
- **Blocked extensions** — deny-list: `exe, dll, bat, cmd, com, msi, scr, vbs, ps1, js, jse, hta, jar, apk, iso, img` (overridable by tenant policy with audit).
- **MIME validation** — declared MIME must intersect policy allow-list.
- **Magic number validation** — first N bytes hashed to a signature table; mismatch with declared MIME → `REJECTED`.
- **Filename sanitization** — NFC normalize, strip control chars, reject reserved names, cap length (255 bytes), replace path separators, deny homoglyph attacks with confusables detector.
- **Duplicate detection** — SHA-256 + size lookup; return existing `SecureFile` for the tenant (dedup respects tenant boundary — never cross-tenant).
- **Rate limiting** — token bucket per `(tenant_id, user_id, ip)`; separate high-water alert for bulk-upload abuse; sliding-window counters in Redis (fallback to `check_rate_limit` DB function).
- **Temporary upload area** — presigned URL points to a dedicated `uploads-quarantine` bucket; objects auto-expire in 24 h if never promoted; promotion is atomic (COPY + verify + DELETE original) after `CLEAN`.

---

## 6. Access Control

Two orthogonal layers combine on every request:

**Layer A — Identity & role (RBAC)** via module 02: e.g., `files.read`, `files.share.external`, `files.override_quarantine`.

**Layer B — Attribute (ABAC)** predicates evaluated per request:
- `actor.tenant_id == file.tenant_id`
- `actor.clearance >= file.classification`
- `time_of_day ∈ policy.allowed_window` (regulated workloads)
- `ip ∈ policy.allowed_cidrs`
- `mfa_recent < policy.max_mfa_age` (for restricted/regulated)

Scopes:
- **Private** — owner + explicit grants.
- **Public** — signed URL with no auth; still logged, still rate-limited, still integrity-verified.
- **Organization** — any active member; obeys classification.
- **Team** — team member set; obeys per-team quota.
- **Role-based** — grant by role slug (e.g., `finance`).
- **ABAC** — declarative predicate stored on `access_policy.rules jsonb`.

Sharing primitives:
- **Temporary links** — short-lived DownloadToken, optional passcode (Argon2id hash stored).
- **Signed URLs** — HMAC over `(token_id, path, exp)` using rotated `URL_SIGNING_KEY`. Verified server-side; storage layer never trusts unsigned reads.
- **Download expiration** — hard-capped; auto-revoke on classification change.
- **Access revocation** — flipping `download_tokens.revoked_at` invalidates every derived signed URL instantly (edge validator checks DB/Redis).

Every decision produces a `SecurityDecision` recorded in `security_events` for auditability.

---

## 7. Encryption Strategy

- **In transit** — TLS 1.3 everywhere; HSTS preload; internal service mesh mTLS.
- **At rest** — AES-256-GCM object encryption; enforced at storage adapter, verified by Security module before allowing `READABLE`.
- **Envelope encryption** — per-object DEK; wrapped by tenant-scoped KEK; KEK wrapped by platform master key held in KMS (Supabase Vault today; AWS KMS / GCP KMS pluggable).
- **Metadata encryption** — sensitive metadata (original filename for regulated classes, uploader IP) stored encrypted with a separate `META_KEK`; searchable fields kept as HMAC digests.
- **Key rotation** — KEK rotated annually or on compromise; DEK never rotated (crypto-shred on delete); URL signing key rotated every 30 days with 30-day overlap validity.
- **Key management** — dedicated `key_registry` table storing key IDs, versions, `activated_at`, `retired_at`, `purpose`; actual key material lives ONLY in KMS/Vault. No plaintext keys in app memory beyond request scope.
- **Envelope on read** — Storage adapter unwraps DEK via KMS `Decrypt` (cached in-process 60 s); Security module enforces classification-driven cache TTLs.
- **CMK (future)** — enterprise tenants BYO KMS ARN; DEKs wrapped in customer KMS; revoking CMK access instantly makes files unreadable (verified via chaos drill).

---

## 8. Integrity Verification

- **On write** — streaming SHA-256 and BLAKE3 computed during ingest; sizes and chunk-tree roots recorded in `integrity_records`.
- **On promote (quarantine → active)** — hash recomputed post-copy; mismatch → abort, alert, keep quarantine copy.
- **On read** — for high-classification files, streaming hash re-computed and compared before response; for low-classification, sampled verification (1% + on-demand).
- **Nightly job** — background integrity sweep: sample 0.1% of files/day, verify hash; drift alert triggers full scan of the affected storage prefix.
- **Version integrity** — every `FileVersion` immutable; new upload = new version + new IntegrityRecord; version pinning available for legal hold.
- **Download verification** — signed URL includes hash prefix; client SDK may verify.
- **Audit validation** — hash-chained `file_audit` verified weekly; break = P1.

---

## 9. Relationships

- **Media Library (00ar)** — calls `SecurityService.decide(op, file, actor)` before every asset action; consumes `security.file.*` events to update asset status badges.
- **Storage (00as)** — the only writer of bytes; refuses writes not accompanied by a `SecurityDecision.evidence_id`.
- **Image Processing** — derivatives inherit parent classification and encryption policy; transformations create new `FileVersion` + IntegrityRecord.
- **Users (00ae)** — identity, MFA state, clearance level.
- **Teams / Organizations** — scoping for AccessPolicy and quotas.
- **Roles & Permissions (02, 00af, 00ag)** — RBAC evaluation.
- **Administration** — quarantine review, break-glass, policy editor, key rotation console.
- **Analytics (06)** — consumes anonymized security events for dashboards.
- **Future AI Platform** — DLP classifier, malware ML, anomaly detection consume the event stream.

---

## 10. REST API Architecture

Namespace: `/api/v1/files/security/*`. All endpoints require Supabase JWT (except public signed-URL redeem) and support `Idempotency-Key` on mutations.

| Method | Path | Purpose | Auth / Scope |
|---|---|---|---|
| POST | `/presign` | Mint upload URL after policy check | `files.upload` |
| POST | `/complete` | Finalize upload → validate → enqueue scan | `files.upload` |
| GET  | `/:file_id` | Get security posture (classification, status, risk) | `files.read` |
| POST | `/:file_id/download-url` | Mint signed download URL | `files.read` + ABAC |
| GET  | `/redeem/:token` | Edge redemption (server-to-storage) | signed token |
| POST | `/:file_id/validate` | Re-run validation (e.g., after policy change) | `files.admin` |
| GET  | `/:file_id/scan` | Latest scan status & history | `files.read.security` |
| GET  | `/:file_id/integrity` | Integrity records + last verification | `files.read.security` |
| POST | `/:file_id/revoke-access` | Revoke all outstanding tokens + optionally quarantine | `files.share.revoke` |
| POST | `/:file_id/quarantine/release` | Dual-approval release | `files.override_quarantine` (2x) |
| GET  | `/events?file_id=&since=&cursor=` | Security event stream | `security.audit.read` |
| GET  | `/threats/reports?since=` | Aggregated threat report | `security.audit.read` |
| POST | `/keys/rotate` | Trigger KEK rotation (admin) | `security.keys.rotate` |

All responses standardized as `{ data, meta, evidence }`. `evidence` contains the `SecurityDecision.id` for traceability.

---

## 11. Database Design

All tables live in `public`; every `CREATE TABLE` in the same migration includes `GRANT` + `ENABLE RLS` + `CREATE POLICY` (per platform invariant).

```sql
-- Policies (bucket/tenant/global)
security_policies(id uuid pk, scope text check (scope in ('global','tenant','bucket','path')),
  scope_ref text, spec jsonb not null, version int, active bool, created_at, created_by)

-- Per-file security identity
secure_files(id uuid pk, tenant_id uuid, storage_object_id uuid,
  classification text, status text, risk_score int, policy_version int,
  owner_id uuid, created_at, updated_at)

file_versions(id uuid pk, file_id uuid references secure_files, version int,
  storage_version_id uuid, size_bytes bigint, mime text, magic_mime text,
  filename_original bytea, filename_hmac bytea, created_at)

integrity_records(id uuid pk, file_version_id uuid unique,
  sha256 bytea, blake3 bytea, chunk_tree_root bytea, verified_at,
  verifier text, signature bytea)

encryption_metadata(file_version_id uuid pk, algo text default 'AES-256-GCM',
  dek_wrapped bytea, kek_id uuid references key_registry, iv bytea, tag bytea)

key_registry(id uuid pk, purpose text, version int, kms_ref text,
  activated_at, retired_at, rotated_from uuid)

-- Scanning
threat_scans(id uuid pk, file_version_id uuid, engine text, engine_version text,
  started_at, finished_at, verdict text check (verdict in ('clean','suspicious','infected','error')),
  signatures jsonb, latency_ms int)

malware_reports(id uuid pk, scan_id uuid unique references threat_scans,
  family text, severity smallint, cvss numeric(3,1), details jsonb)

risk_scores(file_id uuid pk, score smallint, factors jsonb, updated_at)

-- Access
access_policies(id uuid pk, file_id uuid, principal_type text,
  principal_id uuid, role text, rules jsonb, expires_at)

download_tokens(id uuid pk, file_version_id uuid, subject uuid,
  scope text, nbf timestamptz, exp timestamptz, max_uses int,
  used_count int default 0, ip_cidr cidr, ua_hash bytea,
  passcode_hash text, revoked_at timestamptz, created_by uuid)

signed_url_keys(id uuid pk, key_version int, secret_ref text,
  activated_at, retired_at)

-- Audit / events
file_audit(id uuid pk, file_id uuid, actor_id uuid, action text,
  decision text, evidence jsonb, prev_hash bytea, row_hash bytea, created_at)

security_events(id bigint gen by default as identity pk, type text,
  aggregate_id uuid, tenant_id uuid, payload jsonb, occurred_at, published_at)

-- Compliance
compliance_policies(id uuid pk, regulation text, obligations jsonb, active bool)
compliance_bindings(file_id uuid, policy_id uuid, applied_at, primary key(file_id, policy_id))
```

Key indexes:
- `secure_files (tenant_id, status, updated_at desc)` — admin queues.
- `threat_scans (file_version_id, finished_at desc)` — latest verdict.
- `download_tokens (file_version_id) WHERE revoked_at IS NULL` — active token lookup.
- `file_audit (file_id, created_at desc)` — audit chain.
- `security_events (published_at) WHERE published_at IS NULL` — outbox drain.
- BRIN on `security_events(occurred_at)` — long-tail analytics.

Partitioning: `file_audit` and `security_events` monthly by `created_at` / `occurred_at`.

RLS highlights:
- `secure_files` SELECT: `tenant_id = current_tenant() AND has_permission(auth.uid(),'files.read')` OR owner OR active access grant.
- `download_tokens` INSERT/UPDATE: only via SECURITY DEFINER function `mint_download_token()` — no direct client writes.
- `file_audit`: no UPDATE, no DELETE policies at all; only append via `log_file_audit()` SECURITY DEFINER.
- `key_registry`, `encryption_metadata`: `super_admin` + service_role only.

---

## 12. Folder Structure

```text
modules/
  file-security/
    controllers/          # HTTP handlers (thin) → services
    services/
      SecurityService.ts       # top-level decide()
      UploadPipeline.ts        # presign → complete → validate
      ScanOrchestrator.ts      # sync + async scanner coordination
      SignedUrlService.ts      # mint / verify / revoke
      IntegrityService.ts      # hash, verify, drift
      EncryptionService.ts     # envelope crypto wrapper
      QuarantineService.ts     # move, hold, release
    repositories/         # data access, no business logic
    entities/             # SecureFile, FileVersion, ThreatScan, ...
    dto/                  # request/response shapes; wire contracts
    validators/           # zod schemas: mime, size, magic, filename
    middleware/
      authGuard.ts             # JWT + tenant resolution
      rateLimit.ts             # token bucket
      idempotency.ts           # Idempotency-Key store
      abacGuard.ts             # attribute predicate eval
    scanner/
      clamav.driver.ts
      virustotal.driver.ts
      yara.driver.ts
      macie.driver.ts          # future
      sandbox.driver.ts        # future
      registry.ts              # driver selection by policy
    encryption/
      kms.adapter.ts           # KMS/Vault abstraction
      envelope.ts              # DEK/KEK wrap/unwrap
      keyRotation.ts
    authorization/
      rbac.ts
      abac.ts
      policyResolver.ts        # global→tenant→bucket→path
    integrity/
      streamingHash.ts
      driftSweeper.ts
    events/
      emitter.ts               # outbox writer
      types.ts                 # versioned event schemas
      consumers/               # internal projectors (risk score, audit)
    jobs/
      scanQueue.job.ts
      integritySweep.job.ts
      tokenReaper.job.ts       # cleans expired tokens
      keyRotation.job.ts
      quarantineTTL.job.ts
    routes/               # route registration; per-endpoint policies
    config/               # limits, allow/deny lists, feature flags
    tests/
      unit/
      integration/
      malware/               # EICAR + curated corpus
      authz/
      integrity/
      perf/
      pen/                    # scripted pentest scenarios
    shared/                 # cross-cutting utilities used only inside module
```

Rules: `controllers → services → repositories`; entities and DTOs are dependency-free; scanners and KMS are adapters behind interfaces so they are swappable.

---

## 13. Validation Rules

- **File types**: allow-list per policy; magic-byte authoritative.
- **MIME**: declared MIME must be in allow-list AND match magic MIME family.
- **Magic numbers**: signature table maintained; polyglot detector flags files matching multiple formats.
- **File size**: `size_bytes <= policy.max_size` at presign AND at complete (client-reported vs storage-reported reconciled).
- **Checksums**: client MAY submit expected SHA-256; server computes and compares; mismatch → reject.
- **Metadata**: filename length ≤ 255 bytes NFC; strip null bytes; deny reserved names; EXIF stripped for public classification; OOXML relationships scanned.
- **Signed URLs**: signature valid, `now ∈ [nbf, exp]`, `used_count < max_uses`, `ip ∈ ip_cidr`, `ua_hash` matches (if bound), `revoked_at IS NULL`, referring `file_version_id` still `READABLE`.
- **Security policies**: JSON Schema validated on write; version bumped; previous version retained; dry-run diff shown before activation.

All validators expressed as pure zod schemas + policy resolver; unit-tested exhaustively.

---

## 14. Security Architecture

- **Zero Trust** — every request re-authenticated, re-authorized, re-scoped; no ambient trust from network position.
- **Least privilege** — service_role usage restricted to security workers; client roles never see keys, tokens (raw), or scan raw output.
- **RBAC integration** — permission slugs registered in permissions catalog: `files.upload`, `files.read`, `files.share.internal`, `files.share.external`, `files.override_quarantine`, `security.keys.rotate`, `security.audit.read`.
- **ABAC** — tenant, clearance, time, IP, MFA-recency, device-posture predicates.
- **Malware protection** — layered scan (hash reputation → sync ClamAV → async VT + YARA → sandbox for high-risk).
- **Secure downloads** — signed URLs with short TTL, single-use, IP/UA/referer binding, edge verification, integrity re-check.
- **Secure sharing** — external share requires elevated permission, adds watermark for regulated classes, notifies tenant admin.
- **Secure APIs** — every endpoint documented in OpenAPI; request/response validated; error responses never leak internal state (no stack traces, no file paths).
- **OWASP File Upload Top-10** — checklist mapped 1:1 in `docs/security/owasp-file-upload-coverage.md`; CI job asserts coverage stays 100%.

---

## 15. Performance

- **Async malware scanning** — sync fast-path (< 50 ms hash reputation + ClamAV daemon streaming) blocks obvious threats; deep scan runs in queue workers; file is `SCAN_PENDING` and downloadable only if policy allows optimistic-read for its classification.
- **Caching** — Redis caches: policy resolution (60 s), key material handles (60 s), signed-URL token validation (10 s), user permission set (5 min invalidated on role change).
- **Queue processing** — BullMQ-style queues on Redis; separate queues per priority (`sync-scan`, `deep-scan`, `integrity-sweep`, `token-reap`); backpressure via concurrency limits per queue.
- **Parallel validation** — magic-byte, mime, size, filename validated in parallel `Promise.all`; hash streamed while validating.
- **Signed URL caching** — edge validator caches token → decision (positive 10 s, negative 60 s); revocation broadcast via Redis pub/sub for instant invalidation.
- **Query optimization** — hot queries (latest scan, active tokens) covered by composite indexes; use `LATERAL` for latest-per-file joins.
- **Database indexing** — see §11.
- **Storage optimization** — quarantine on cheap tier; promote to hot tier only after `CLEAN`; large-file scans use range reads + streaming to avoid full download.

Targets: presign p95 < 100 ms; sync validation p95 < 250 ms; deep-scan p95 < 30 s for ≤ 25 MB; download decision p95 < 20 ms; signed URL verification p99 < 10 ms.

---

## 16. Monitoring

Metrics (Prom-style):
- `filesec.upload.result{result}` — accepted/rejected reason breakdown.
- `filesec.scan.verdict{engine,verdict}`.
- `filesec.scan.latency_seconds` histogram.
- `filesec.download.decision{decision,reason}`.
- `filesec.token.mint_rate`, `filesec.token.redeem_rate`, `filesec.token.revoke_rate`.
- `filesec.integrity.drift_total` — must be 0.
- `filesec.quarantine.depth` — active quarantined files.
- `filesec.api.latency_seconds{route}`.

Alerts:
- Any `integrity.drift_total > 0` → P1.
- Malware verdict rate > baseline 5× (5 min) → P2 (possible campaign).
- Blocked-download rate spike on a single file → possible exfil attempt.
- Scan queue backlog > 10 min → P2.
- KMS unwrap error rate > 0.1% → P1.

Dashboards: "Threat posture", "Upload health", "Download health", "Key & crypto", "Quarantine queue".

---

## 17. Logging & Auditing

- **Upload logs** — every presign, complete, reject with reason + evidence id.
- **Download logs** — every token mint, redeem, revoke, deny with actor, IP, UA hash.
- **Access logs** — every `SecurityDecision`; sampled at 100% for non-public classifications.
- **Threat logs** — full scan verdicts, engine versions, signatures matched.
- **Malware logs** — normalized reports with family, severity, remediation.
- **Integrity logs** — verification runs, drift events, chain checks.
- **Security logs** — key rotations, policy edits, break-glass activations.
- **Compliance logs** — mapping of file → regulation → obligations satisfied.

Storage: hot 90 days in Postgres partitions; warm 2 years in `audit_log_archives` (existing 11-audit pattern); cold 7 years in encrypted Storage bucket `audit-exports`. Hash-chained per `file_id` for tamper evidence; signed manifest per monthly export.

---

## 18. Event-Driven Architecture

Outbox pattern via `security_events` table; drained to internal projector + external bus (Postgres LISTEN/NOTIFY today; NATS/Kafka future).

Event catalog (versioned, `v1` suffix omitted):

| Event | Producer | Consumers |
|---|---|---|
| `security.file.uploaded` | UploadPipeline | Media Library, Analytics, ScanOrchestrator |
| `security.threat.detected` | ScanOrchestrator | Admin, Notifications, Analytics, future SIEM |
| `security.scan.completed` | ScanOrchestrator | RiskScorer, MediaLibrary status projector |
| `security.access.granted` | SecurityService | Analytics, Audit |
| `security.access.revoked` | SecurityService | Edge cache invalidator, Analytics |
| `security.url.signed` | SignedUrlService | Analytics (rate patterns), Audit |
| `security.integrity.verified` | IntegrityService | Compliance projector |
| `security.integrity.drift_detected` | IntegrityService | Admin P1, Incident bot |
| `security.download.completed` | Edge validator | Analytics, Billing (egress meter) |
| `security.policy.updated` | Admin | Policy cache invalidator, Audit, MediaLibrary re-eval |
| `security.key.rotated` | EncryptionService | Storage adapter cache invalidation, Compliance |
| `security.quarantine.released` | QuarantineService | Notifications, Audit |

Contract rules: additive-only fields; breaking changes require new `vN`; consumers pin the version they understand.

---

## 19. Integration Strategy

- **Media Library / Image Processing** — call `SecurityService.decide()` on every mutating op; subscribe to `security.threat.detected` to flip asset status to `blocked`; subscribe to `security.scan.completed` to update badges.
- **Storage** — refuses writes without an `evidence_id`; delegates encryption metadata to this module.
- **Users / Teams / Orgs** — provide identity, clearance, membership consumed by ABAC.
- **Roles & Permissions** — permission slugs registered here; RBAC enforced by shared middleware.
- **Administration** — quarantine console, key rotation console, policy editor, break-glass workflow, evidence viewer.
- **Analytics** — consumes anonymized event stream; classification and IPs hashed before landing in warehouse.
- **Notifications** — on `security.threat.detected` (tenant admin), `security.quarantine.released`, `security.integrity.drift_detected` (on-call).
- **Future AI Platform** — ML DLP, ML malware classification, anomaly detection consume the same event stream; feedback loop writes to `risk_scores`.

---

## 20. Testing Strategy

- **Unit** — validators (magic bytes, filename, size), signed URL codec, envelope crypto, ABAC predicates, policy resolver precedence.
- **Integration** — full upload pipeline against ephemeral Postgres + MinIO + ClamAV daemon; RLS assertions via `supabase test db` (pgTAP-style).
- **Malware detection** — EICAR test file, curated benign+malicious corpus (kept in encrypted Storage, access-gated), YARA rule regression suite; nightly VT smoke.
- **Authorization** — matrix tests: (role × classification × op × tenant) with fixture users; assert deny by default.
- **Integrity** — mutate bytes at storage layer, assert drift detection catches within one sweep; chain-break simulation triggers alert.
- **Performance** — k6 scripts: 10k presigns/min, 1k concurrent uploads, 100k signed URL redeems/min.
- **Security penetration** — quarterly external pentest; internal red-team scenarios: IDOR on token, signature confusion, polyglot upload, ZIP bomb, ransomware simulation, key exfil attempt.
- **Regression** — every fixed CVE-adjacent bug gets a permanent test.

CI gates: 100% coverage on validators and authorization; no merge if OWASP checklist coverage drops.

---

## 21. Scalability

- **Billions of files** — partitioned tables, BRIN indexes on time columns, sharding-ready keys (`tenant_id, file_id`) so we can range-shard later without app rewrite.
- **Millions of daily uploads** — presign is stateless and horizontally scalable; scanning workers scale independently on queue depth.
- **Enterprise customers** — dedicated scan workers for tenants with private signature feeds; per-tenant KMS.
- **Multi-tenant** — `tenant_id` on every row; RLS enforced; noisy-neighbor mitigated by per-tenant queue quotas.
- **Global regions** — regional buckets + regional scan workers + regional edge validators; signed URL keys replicated (read-only) to every region; write path pinned to home region.
- **Horizontal scaling** — all workers stateless; state in Postgres + Redis; queue-driven.
- **Distributed security workers** — pool per engine per region; leader election only for singleton jobs (key rotation).
- **Microservices migration** — module is a modular monolith today with strict internal contracts (services + events); extraction to standalone service is a deploy-topology change, not a code rewrite.

---

## 22. Common Anti-Patterns

| Anti-pattern | Why it fails | Correct approach |
|---|---|---|
| Trusting `Content-Type` header | Trivially spoofed | Magic-byte authoritative; declared MIME must match |
| No malware scanning | One infected file → tenant-wide reputational damage | Multi-engine layered scan; block on hit |
| Public storage by default | Accidental data exposure | Private by default; public requires explicit policy + review |
| Weak signed URLs (long TTL, no binding) | Leaked URL = permanent exfil | Short TTL, single-use, IP/UA binding, server-side token backing |
| Improper permission validation (client-side only) | Attacker bypasses UI | Every op re-evaluates RBAC + ABAC server-side |
| Weak encryption (AES-CBC, ECB, custom crypto) | Padding oracle, key reuse | AES-256-GCM only; envelope; KMS-managed keys |
| No audit trail | Cannot investigate incidents | Hash-chained append-only audit; monthly signed exports |
| No integrity verification | Silent tampering | SHA-256 + BLAKE3 on write; sampled + on-demand verify |
| Ignoring EXIF/metadata leakage | GPS + device leakage | Strip metadata for public; encrypt for regulated |
| Single scanner engine | Zero-day miss | ≥ 2 engines + heuristics + sandbox for high-risk |

---

## 23. Enterprise Best Practices

- **Zero Trust security** — never trust, always verify, per request, per resource.
- **Cloud storage security** — private by default, signed access only, region-aware, encrypted at rest.
- **File protection** — layered scan, integrity by default, immutable versions, crypto-shred on delete.
- **Compliance** — map controls to regulations; automated evidence generation; retention enforced by schema, not process.
- **Performance** — sync path minimal, async everything else, cache aggressively but invalidate correctly.
- **Scalability** — stateless services, partitioned data, queue-based work, regional isolation.
- **Maintainability** — one entrypoint (`SecurityService.decide`), adapters for every external dependency, versioned events.
- **Developer experience** — SDK with typed `SecurityDecision`, dev mode with pretty error reasons, `--dry-run` policy edits, replayable event log.
- **Operational excellence** — runbooks for every alert, quarterly game days (malware campaign, key rotation, CMK revoke), on-call rotation with paging SLO 5 min.

---

## 24. Implementation Roadmap

### Phase 1 — Foundation (Weeks 1-3)
- **Objectives**: baseline secure uploads, magic-byte validation, signed URLs, hash-chained audit.
- **Deliverables**: `secure_files`, `file_versions`, `integrity_records`, `download_tokens`, `signed_url_keys`, `file_audit` tables with RLS + GRANT; UploadPipeline; SignedUrlService; policy resolver v0 (global only).
- **Dependencies**: Storage (00as) presign; Auth (01).
- **Priority**: P0. **Complexity**: M.
- **Validation**: EICAR blocked; magic-byte mismatch rejected; signed URL round-trip; audit chain verifiable.

### Phase 2 — Malware scanning (Weeks 4-6)
- **Objectives**: sync ClamAV + async VirusTotal, quarantine workflow.
- **Deliverables**: ScanOrchestrator, `threat_scans`, `malware_reports`, QuarantineService, admin review UI, `security.threat.detected` events.
- **Dependencies**: Phase 1; Redis queues.
- **Priority**: P0. **Complexity**: M.
- **Validation**: corpus test suite ≥ 99.5% precision; quarantine → release flow works with dual approval.

### Phase 3 — Access control depth (Weeks 6-8)
- **Objectives**: full RBAC + ABAC; per-file access policies; revocation propagation.
- **Deliverables**: `access_policies`, ABAC guard, revocation broadcast, external-share flow with watermark.
- **Dependencies**: RBAC (02), Users/Teams (00ae/00ah).
- **Priority**: P0. **Complexity**: M.
- **Validation**: authorization matrix tests green; revoke propagates in < 2 s.

### Phase 4 — Encryption & keys (Weeks 8-11)
- **Objectives**: envelope encryption; KEK rotation; metadata encryption for regulated classes.
- **Deliverables**: `encryption_metadata`, `key_registry`, KMS adapter, keyRotation.job, rotation console.
- **Dependencies**: Storage adapter hooks.
- **Priority**: P0. **Complexity**: L.
- **Validation**: rotation game day; unwrap latency < 20 ms p95; retired KEK still decrypts old objects.

### Phase 5 — Integrity & compliance (Weeks 11-13)
- **Objectives**: streaming verify on read; drift sweeper; compliance policy bindings.
- **Deliverables**: IntegrityService, driftSweeper.job, `compliance_policies`, `compliance_bindings`, monthly signed audit export.
- **Priority**: P1. **Complexity**: M.
- **Validation**: mutated object triggers drift alert; export manifest validates.

### Phase 6 — Observability & incident response (Weeks 13-14)
- **Objectives**: dashboards, alerts, runbooks, break-glass.
- **Deliverables**: Prom metrics, alert rules, on-call runbooks, break-glass workflow.
- **Priority**: P1. **Complexity**: S.
- **Validation**: paging drill; MTTA < 5 min.

### Phase 7 — Performance & scale (Weeks 15-17)
- **Objectives**: Redis caches, edge validator, regional workers.
- **Deliverables**: policy cache, token cache, edge redeem endpoint, per-tenant queue quotas.
- **Priority**: P1. **Complexity**: M.
- **Validation**: k6 targets met (see §15).

### Phase 8 — Advanced threats (Weeks 18-22)
- **Objectives**: YARA rules, sandboxing, polyglot detection, ZIP bomb guard, macro-doc analysis.
- **Deliverables**: additional scanner drivers; heuristic rules; sandbox worker.
- **Priority**: P2. **Complexity**: L.
- **Validation**: red-team scenarios blocked.

### Phase 9 — AI, DLP, CMK, multi-region (Q3-Q4 2026)
- **Objectives**: ML DLP; ML malware; customer-managed keys; regional isolation; ransomware behavioral detection.
- **Deliverables**: DLP classifier, ML scanner driver, CMK onboarding flow, regional replication guardrails.
- **Priority**: P2. **Complexity**: XL.
- **Validation**: CMK revoke → reads fail in < 30 s globally; DLP precision/recall targets met.

---

## 25. Future Readiness

- **AI threat detection** — ML classifier plugged in as another `scanner/` driver; risk score consumes probability output.
- **AI malware classification** — replaces family heuristics with learned models; A/B tested against signature engines.
- **DLP** — content-aware classifier tags files (PII/PHI/PCI); enforces stricter policy automatically; blocks external share on regulated classes.
- **Customer-Managed Encryption Keys (CMK)** — `key_registry.kms_ref` already supports arbitrary KMS ARNs; adapter is polymorphic.
- **Immutable storage** — legal-hold flag on `file_versions` prevents delete; enforced by trigger + storage lifecycle policy.
- **Compliance automation** — `compliance_bindings` + evidence export enable auto-generated SOC 2 / ISO 27001 / HIPAA control evidence.
- **Ransomware detection** — behavioral analytics on entropy delta, mass-rename patterns, per-tenant baseline; anomaly triggers instant tenant-wide read-lock.
- **Secure external sharing** — recipient identity verification (email OTP, SSO), watermarking, expiring vault portal.
- **Cross-region security replication** — signing keys, policies, and token revocations replicated globally; write pinning honored.
- **Enterprise governance** — per-tenant policy repos with version control (GitOps for security policies), approval workflows, drift detection.

---

**End of module 00at — File Security Architecture.**
