# 11. Audit & Activity Logs

## 1. Purpose & scope
Immutable, queryable record of security- and compliance-relevant actions. Feeds admin review, incident forensics, and regulatory export.

## 2. Non-goals
- Business analytics (module 6).
- Application error tracing (module 17).

## 3. Domain model
```
audit_logs(id, actor_id, action, entity_type, entity_id, diff jsonb, ip_hash, ua, created_at)
audit_log_archives (same schema; cold storage for > 90 days)
```
Invariants:
- Append-only; no `UPDATE`, no `DELETE` from application code.
- Archives are created by a SECURITY DEFINER function that moves rows out atomically.
- Diff is `{ before, after }` for updates; `{ after }` for create; `{ before }` for delete.

## 4. Data model
- `audit_logs` above. Partition monthly by `created_at`.
- Indexes: `(actor_id, created_at desc)`, `(entity_type, entity_id, created_at desc)`, `(action, created_at desc)`.
- Optional: append-hash column `prev_hash` + `row_hash = sha256(prev_hash || row)` to make tamper detectable (deferred).

## 5. RLS & authorization
- `SELECT` requires `audit.read` permission. Self-read of own actions granted to all authenticated users on a filtered view `v_my_audit`.
- No client `INSERT`; only via `log_audit(...)` (SECURITY DEFINER).
- No `UPDATE`/`DELETE` policies at all (revoked).

## 6. API surface
Server helper `log_audit(action, entity_type, entity_id, diff)` — already implemented. Called from:
- Admin edge functions.
- DB triggers on critical tables (`user_roles`, `subscriptions`, `feature_flags`, `tenants`).
- Client mutation hooks that pass through an edge function for auditability.

Admin UI query: `GET /admin/audit?actor=&entity_type=&entity_id=&action=&since=&cursor=`.

## 7. State & caching
Admin viewer uses cursor pagination on `created_at`. No caching; freshness matters.

## 8. UX surfaces
- `/admin/audit` list + filters + JSON diff viewer.
- Per-entity "Activity" tab on user/workspace/tool pages.

## 9. Background jobs
- Weekly `archive_old_audit_logs(90)` (SECURITY DEFINER) moves rows > 90 days to `audit_log_archives`. Already scheduled (Sun 03:00 UTC).
- Monthly export: dump last month's archives to Storage `audit-exports` bucket (encrypted, private) for regulator retention 7 years.
- Partition creator 7 days ahead; drop tables > 90 days after archive succeeds.

## 10. Observability
- `audit.write.rate`, `audit.query.latency`.
- Alert: any `DELETE` attempt on `audit_logs` (should be zero); archive job failure.

## 11. Security & privacy
- Diff may contain PII; treat as sensitive. Encrypt archive exports at rest (Storage server-side encryption; add customer-managed key for enterprise).
- Redaction rules: password fields never included in diff; email hashed in `ip_hash`-style column when needed.
- Tamper detection: hash chain optional; export a signed manifest per archive batch.

## 12. Performance & scale
- 10M rows/month baseline; partitioning keeps query < 200 ms.
- Retention: hot 90 days (Postgres), warm 2 years (archives table), cold 7 years (Storage).

## 13. Failure modes
| Failure | Mitigation |
|---|---|
| Archive job partial | idempotent CTE with `RETURNING`; safe to re-run |
| Partition missing | ahead-of-time creator + alert if < 3 days runway |
| Diff bloat | cap `diff` size at 32 KB; store overflow to Storage referenced by `diff.$ref` |

## 14. Testing
- Trigger tests: mutation on watched table produces audit row with correct diff.
- Migration test: run archive on synthetic 1M rows, verify counts and integrity.

## 15. Rollout & migration
Already GA. Add hash chain when compliance requires (SOC 2 Type II likely triggers).

## 16. Cost model
Postgres + Storage. Storage exports ~$0.021/GB-month; a year of archives typically < 10 GB.

## 17. Open questions
- SIEM streaming (Datadog / Splunk HEC)? Add outbound webhook once enterprise customer requests.
- User-facing "download my data" (GDPR Article 15) endpoint reads `v_my_audit`.
