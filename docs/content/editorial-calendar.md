# Editorial calendar

Cadence: **10 refreshes per week**, split across categories so no vertical
starves. Every slot targets one tool page and one outcome (promote status,
refresh copy, add use case, fix audit finding). Bump `updatedAt` on every
merged change so sitemap `<lastmod>` stays honest.

## Weekly split (Mon-Fri)

| Day | Slot 1 | Slot 2 |
|---|---|---|
| Mon | PDF promotion | Image promotion |
| Tue | PDF refresh | Data promotion |
| Wed | Image refresh | Doc refresh |
| Thu | PDF gold pass | Image gold pass |
| Fri | Audit follow-up (missing.md, thin.md) | Cross-link + related pass |

## Owners

Assignments live in `docs/content/owners.md`. The category lead owns their
slot for the week; reviewer signs off in PR.

## Definition of done (per slot)

1. Registry entry updated (`content.status` bumped or fields expanded).
2. `bun scripts/audit-content.ts` passes locally with zero hard failures.
3. `updatedAt` bumped to the merge date.
4. Cross-links (`relatedIds`) point to at least 3 live tools.
5. If promoted to `gold`: author + reviewer + privacyNote all present.

## Backlog source

Pull work from these audit reports, in order:

1. `docs/content/reports/thin.md` | seed or missing 5+ sections
2. `docs/content/reports/missing.md` | missing specific sections
3. `docs/content/reports/duplicate.md` | near-duplicate copy
4. `docs/content/reports/ai-readiness.md` | answer length + FAQ gaps

## Quarterly review

Every 90 days, sweep `updatedAt` for entries older than 180 days and
schedule a refresh slot before the age hits 365 (the D+365 target).
