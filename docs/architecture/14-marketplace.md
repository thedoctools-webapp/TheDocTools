# 14. Marketplace (future)

## 1. Purpose & scope
Third-party developers publish listings (tools, templates, integrations) with versions; users install; developers earn payouts. Depends on module 7 (billing) and module 5 (files).

## 2. Non-goals
- Runtime sandbox for arbitrary developer code v1 — v1 restricts listings to declarative configs and pre-approved plug-in types.
- Rating manipulation defenses beyond basic dedupe (defer to trust & safety later).

## 3. Domain model
```
developer_applications 1──1 approved developer profile (via user_roles.role='developer')
marketplace_listings 1──N listing_versions
marketplace_listings 1──N listing_reviews
listing_installs (user_id, listing_id, version_id, installed_at)
developer_payouts(developer_id, period, amount_cents, status, provider_payout_id)
```
Invariants:
- Only one `latest` version per listing (via partial unique index).
- Installs reference a specific version; upgrades are new install rows.
- Payouts computed monthly from installs × unit price − platform fee.

## 4. Data model (highlights)
- `marketplace_listings(id, developer_id, slug UNIQUE, name, category, description, price_cents, currency, status ENUM(draft,pending_review,approved,rejected,archived), listing_type, config_schema jsonb)`.
- `listing_versions(id, listing_id, version semver, changelog, artifact_url, published_at)`.
- `listing_installs(id, user_id, workspace_id, listing_id, version_id, installed_at, uninstalled_at)`.
- `listing_reviews(id, listing_id, user_id, rating 1..5, body, created_at)` UNIQUE(listing_id, user_id).
- `developer_payouts(id, developer_id, period_start, period_end, amount_cents, currency, status, provider_payout_id, created_at)`.

## 5. RLS & authorization
- Listings: SELECT `status='approved'` for all; developer sees own drafts; reviewers see `pending_review`.
- Versions: same as listing.
- Installs: SELECT/DELETE (uninstall) self; INSERT self after purchase server-side.
- Payouts: SELECT developer self; write server only.

## 6. API surface
- `POST /marketplace/listings` (developer) → draft.
- `POST /marketplace/listings/:id/submit` → status → `pending_review`.
- `POST /admin/marketplace/listings/:id/{approve,reject}` (reviewer).
- `POST /marketplace/listings/:id/install { version_id }` → checks purchase, records install.
- `GET /marketplace` public search.

## 7. State & caching
Public catalog SSG-cached (60s revalidate). Install actions optimistic.

## 8. UX surfaces
- `/marketplace` catalog.
- `/marketplace/:slug` detail with reviews and versions.
- `/developer/listings` developer dashboard.
- `/admin/marketplace/review` reviewer queue.

## 9. Background jobs
- `payout_calculator` (monthly, 1st @ 04:00 UTC): aggregates prior month installs, creates `developer_payouts` rows, initiates Paddle payout.
- `listing_signature_verifier`: on new version, verify uploaded artifact SHA against `checksum_sha256` stored at upload.
- Weekly `stale_draft_cleanup`.

## 10. Observability
- `marketplace.listing.status_change{from,to}`.
- `marketplace.install{listing_id}`.
- `marketplace.payout{status}`.
- Alert: payout failure, review queue > 20 items.

## 11. Security & privacy
- Artifacts scanned like all uploads (module 5).
- Config schemas validated with Zod at install; reject unknown keys.
- Developer verified (tax form, KYC) before first payout.
- Fraud: rate-limit installs per user; detect self-install patterns.

## 12. Performance & scale
- Catalog list p95 < 300 ms.
- Payout job < 10 min for 10k developers.

## 13. Failure modes
| Failure | Mitigation |
|---|---|
| Payout provider error | pause payout batch, notify; retry manually |
| Malicious listing approved | quick-revoke tool that hides listing and pushes uninstall notification |
| Version regression | users can pin previous version; auto-rollback CTA |

## 14. Testing
- Reviewer flow E2E.
- Payout arithmetic property tests (installs × price − fee = payout).

## 15. Rollout & migration
Blocked by module 7 GA. Pilot with 5 invited developers behind flag `marketplace.enabled`. Public open after review SLA meets < 48h.

## 16. Cost model
Platform fee 20% (industry standard) covers hosting, review, payout ops.

## 17. Open questions
- Sandboxed runtime (WASM / isolated Deno) for executable listings — separate design doc.
- Refund policy → integrate with Paddle refund webhook.
