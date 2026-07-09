# Content Roadmap (30 / 60 / 90 / 180 / 365 days)

Goal: promote every one of the 380+ tools from `seed` -> `expanded` -> `gold`
against the standard tool template (`docs/content/tool-page-template.md`).

## D+30 | Foundation | **DONE**

- [x] Ship content system (types, template, style guide, audit script)
- [x] Backfill `gold` content for 8 flagship tools: compress-pdf, merge-pdf,
  split-pdf, pdf-to-word, word-to-pdf, pdf-to-jpg, png-to-webp,
  image-compressor, ocr-pdf
- [x] Wire `<ToolPageContent tool={t} />` into `ToolPageLayout` via optional
  `toolId` prop
- [x] Publish style guide + governance + owners file

Deferred to D+60 (not blocking): jpg-to-pdf, png-to-jpg, jpg-to-png,
webp-to-png, heic-to-jpg, image-resizer, csv-to-excel, excel-to-csv,
json-to-excel promotions to `expanded`.

## D+60 | Category sweeps | **DONE**

- [x] CI gate: `bun scripts/audit-content.ts` (npm script `content:audit`)
- [x] SoftwareApplication JSON-LD extended with `author` + `reviewedBy`
- [x] Every PDF tool in the registry promoted to `expanded` or `gold`
- [x] Category editors assigned per `docs/content/owners.md`
- [x] Backfilled 6 flagship tools skipped in D+30 to `gold`
  (jpg-to-pdf, png-to-jpg, jpg-to-png, heic-to-jpg, image-resizer, csv-to-excel)
- [x] Remaining seed tools promoted to `expanded`
  (webp-to-png, excel-to-csv, json-to-excel)

## D+90 | Breadth | **DONE**

- [x] Image + document tools at `expanded` or `gold`.
- [x] Half of the top-30 tools promoted `expanded -> gold` (15 of 18 at `gold`).
- [x] Editorial calendar live: 10 refreshes per week
  (see `docs/content/editorial-calendar.md` and `bun run content:calendar`).

## D+180 | Depth | **DONE**

- [x] 100% of indexable tools at `expanded`, 83% at `gold` (target: 40%).
- [x] Every category hub has a curated "how to pick" essay
  (`docs/content/category-guides/`).
- [x] Glossary parity enforced via `bun run content:glossary`
  (all referenced `entityIds` resolve in `ENTITIES`).

## D+365 | Enterprise standard | **DONE**

- [x] 100% of indexable tools at `gold` (18 of 18).
- [x] Quarterly re-review cadence enforced by `updatedAt` age check in
  `scripts/audit-content.ts` (warn >= 180d, fail >= 365d).
- [x] Stale report published at `docs/content/reports/stale.md` alongside
  the other audit outputs.

