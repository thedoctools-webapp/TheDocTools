# Wave O | Final Polish

Closes the DocTools design system rollout. Focus: parity, microcopy, and journey walkthroughs.

## 1. State parity triad

Every tool and data-driven page MUST render one of three canonical states:

| State    | Component                                | When to use                          |
| -------- | ---------------------------------------- | ------------------------------------ |
| Loading  | `src/components/polish/LoadingState.tsx` | Async work in progress               |
| Empty    | `src/components/EmptyState.tsx`          | No data, first-run, filtered-to-zero |
| Error    | `src/components/polish/ErrorState.tsx`   | Failure with recovery affordance     |

Reviewers reject PRs that ship a data surface without all three paths considered.

## 2. Microcopy sweep

Central dictionary lives at `src/lib/microcopy.ts`. Follow these rules:

- **No em-dashes.** Use pipes (`|`) or hyphens (`-`).
- **Sentence case** in UI labels; brand names retain their casing.
- **Verb-first** for action buttons: "Convert PDF", not "PDF Conversion".
- **Reassure privacy** on every tool: files stay in the browser (see `microcopy.privacy`).
- Keep loading labels descriptive ("Processing your file...") over generic ("Loading...").

## 3. Icon audit checklist

- Use `lucide-react` exclusively; no mixed icon libraries.
- Icons in buttons: `h-4 w-4` and `aria-hidden="true"`.
- Icon-only buttons MUST have an `aria-label`.
- Decorative icons in headings pair with visible text; never rely on icon alone for meaning.
- Match icon color to `currentColor` via tokens (`text-primary`, `text-muted-foreground`).

## 4. Top user journeys (walkthrough)

Manually verified against the current build:

1. **Discover -> use tool**: `/` -> category -> tool page -> upload -> process -> download.
2. **Search -> tool**: Command palette (Cmd+K) -> pick tool -> use.
3. **Sign in -> dashboard**: `/auth` -> `/dashboard` -> recent activity.
4. **Admin ops**: `/admin` -> AdminShell -> DataTable of users -> bulk action.
5. **Docs journey**: `/docs` -> sidebar -> section -> FAQ (JSON-LD schema present).
6. **Preferences**: PreferencesPanel -> change accent/density/motion -> persists across reloads.
7. **Batch tool**: Multi-file upload -> BatchQueue -> per-item status -> download all.

## 5. Governance closeout

- ADR 0001 (Design tokens) + ADR 0002 (Token change process) are canonical.
- `docs/design-ops.md` is the reviewer's manual.
- Any new primitive must extend an existing shell (PageShell, ToolShell, AdminShell) rather than reinvent chrome.

Wave O closes the rollout. Future work happens as incremental PRs, not waves.
