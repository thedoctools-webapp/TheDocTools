# Contributing to DocTools

Thanks for helping build DocTools. This document defines the non-negotiable
conventions. Everything else is style.

## Design tokens

Read `docs/adr/0001-design-tokens.md` first. Every color, spacing, radius,
shadow, motion, and z-index value flows from `src/index.css` through
`tailwind.config.ts`.

- Never write `text-white`, `bg-white`, `bg-black`, `text-gray-*`, or raw
  hex outside `src/components/ui/**` and `src/pages/playground/**`.
- New visual value | extend the token layer first, consume via Tailwind
  utility second.
- Dark mode ships for free when you use tokens.

## Batch tools

Any tool that processes multiple files MUST use `runBatch` from
`src/lib/batchProcess.ts`. It handles progress math, yields to the main
thread between files, and announces to screen readers. Pass a meaningful
`itemLabel` ("PDFs", "images") so the announcement reads well.

## Types

- Import `Database` from `src/integrations/supabase/types.ts` and let the
  Supabase client infer row shapes. Avoid `as any` on `supabase.from(...)`.
- Prefer `unknown` + narrowing over `any` for third-party payloads
  (pdf-lib, canvas, xlsx). Per-file `// eslint-disable-next-line
  @typescript-eslint/no-explicit-any` is fine when the payload really is
  arbitrary.

## Accessibility

- Every icon-only button gets an `aria-label`.
- Long-running work announces via `announce()` from `src/lib/toolAnnouncer.ts`
  (or automatically via `runBatch`).
- Non-color affordance for status | badges get a dot or icon, never rely on
  hue alone.
- Test at 200% zoom and with `prefers-contrast: more`.

## Backend

- Never edit `src/integrations/supabase/*` | auto-generated.
- Every new public table needs `GRANT` + `ENABLE RLS` + policies in the
  same migration.
- Roles live in `user_roles`, checked via the `has_role` function. Never
  put roles on `profiles`.

## Copy

- Never use em-dashes (`|`) in user-facing strings. Use `|` or `-`.
- Never say "Supabase" in user-facing copy | say "Lovable Cloud", "backend",
  "database", "auth".

## Definition of done

- Typechecks.
- Builds.
- If it touches batch processing, run one tool with 20+ files and confirm
  the page stays interactive.
- If it touches design, verify dark mode.
