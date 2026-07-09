# Design Ops

Operational guide for maintaining the DocTools design system. See
`docs/adr/0001-design-tokens.md` for the vocabulary and
`docs/adr/0002-token-change-process.md` for how to change it.

## Directory map

```
src/
  index.css                         # tokens (:root + .dark)
  tailwind.config.ts                # class mirrors
  components/
    ui/                             # shadcn primitives (exception zone)
    layout/PageShell.tsx            # PageContainer / PageHeader / PageBody / PageSection
    navigation/AutoBreadcrumbs.tsx  # route-derived breadcrumbs
    marketing/sections/             # SectionHeader, FeatureGrid, LogoWall, FAQ, CTA
    data/                           # StatCard, DataTable, BeforeAfter
    tool/                           # ToolShell, BatchQueue, ShareSheet
    forms/                          # FormField, Wizard
    a11y/                           # SkipLink, VisuallyHidden, LiveRegion
    motion/                         # Motion, Reveal (Stagger, Transition)
    result/ResultShell.tsx          # shared Download* backend
    preferences/PreferencesPanel.tsx
  contexts/PreferencesContext.tsx   # accent / density / motion
  hooks/
    useReducedMotion.ts
    useUndoRedo.ts
  lib/
    notify.ts                       # sonner wrapper (severity hierarchy)
    validators.ts                   # shared Zod schemas
```

## Adding a new primitive

1. Pick the correct home from the map above. If none fits, propose a new
   folder in the PR description and cross-reference this doc.
2. Consume tokens only. No raw hex, no `text-gray-500`, no `bg-slate-950`.
3. Cover the four state axes: default / hover / focus-visible / disabled.
4. If interactive, meet WCAG 2.2 AA: 24x24 minimum target, visible focus
   ring, keyboard operable, correct ARIA.
5. Add a playground demo under `src/pages/playground/` when the shape is
   not obvious from the source.
6. Document the public API in the file's top comment.

## Adding a new tool page

1. Compose `PageContainer` + `PageHeader` from `@/components/layout/PageShell`.
2. Compose `ToolShell` from `@/components/tool/ToolShell` for the
   Input -> Options -> Preview -> Result arc.
3. Render `AutoBreadcrumbs` at the top (already inside `ToolPageLayout`).
4. Use `ResultShell` (via `DownloadResult` / `DownloadResultFile` / `DownloadZipResult`)
   for the success state - never hand-roll the done screen.
5. Use `notify.{success|warning|danger|progress}` for toasts.
6. Announce async progress with `LiveRegion` or `announce()`.

## Adding a new dashboard/admin page

1. Wrap in `DashboardLayout` (`/dashboard/*`) or `AdminShell` (`/admin/*`).
2. Above data lists: `PageToolbar` for search/filter/actions and
   bulk-selection banner.
3. For records: `DataTable` (client-side sort/filter/paginate) unless the
   page needs virtualization or column pinning - then drop to the raw
   `@/components/ui/table` primitives.
4. For KPIs: `StatCard` from `@/components/data/StatCard`.
5. Empty states: `EmptyState` from `@/components/EmptyState`.

## Adding a new marketing section

1. Compose from `@/components/marketing/sections/*`:
   `SectionHeader`, `FeatureGrid`, `LogoWall`, `FAQ`, `CTA`.
2. Wrap in `MarketingPage` for SEO chrome or `PageContainer width="lg"`
   for finer control.
3. Emit JSON-LD only when the content matches the schema shape
   (`FAQ` -> `FAQPage`, blog posts -> `Article`, etc.). Never fabricate.

## Governance guardrails

- **ESLint token guard** (`eslint.config.js`) warns on raw color utilities
  and hex literals outside `src/components/ui/**` and `src/pages/playground/**`.
- **Reviewers block on** untokenized colors, hand-rolled result screens,
  hand-rolled download UI, hand-rolled empty states, ad-hoc toast calls
  (`toast.success` from `sonner` directly - use `notify.success` instead),
  and hand-rolled breadcrumbs.

## Playground

`src/pages/playground/` hosts the interactive references for tokens and
utilities (color harmony, bezier, contrast checker, flexbox, grid). New
primitives ship with a playground demo when the shape benefits from it.

## Reference ADRs

- ADR-0001 - Design tokens vocabulary
- ADR-0002 - Design token change process
