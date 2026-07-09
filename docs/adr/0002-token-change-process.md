# ADR 0002 - Design Token Change Process

Status: Accepted
Date: 2026-07-09
Supersedes: none

## Context

DocTools ships four surfaces (marketing, app, dashboard, admin) that share
one design system. Ad-hoc color/spacing/radius edits caused visual drift
during Phase 1: a stat card in admin used one shadow, the same card in
dashboard used another; a "success" pill in `Status.tsx` was green-500
while the same intent in `Health` was emerald-400. ADR-0001 established
the token vocabulary. This ADR defines the process for changing it.

## Decision

Design tokens live in exactly two places:

1. `src/index.css` - CSS custom properties keyed under `:root` and `.dark`.
2. `tailwind.config.ts` - Tailwind class mirrors that read those variables.

Any change to color, spacing, radius, shadow, motion, or typography tokens
follows this process:

1. **Propose** - add or edit the variable in `src/index.css` first. Every
   token needs a comment describing intent, not appearance ("success" not
   "green").
2. **Mirror** - if the token needs a Tailwind class (`bg-*`, `text-*`,
   `shadow-*`), add it to `tailwind.config.ts` in the same commit. If it
   only needs to be reachable via `hsl(var(--x))` or `var(--x)`, skip the
   Tailwind mirror.
3. **Verify contrast** - every foreground/background pair meets WCAG AA
   in both `:root` and `.dark`. Use `src/pages/playground/ColorAccessibilityChecker.tsx`.
4. **Update ADR-0001** - add the new token to the vocabulary table.
5. **Purge leaks** - run `rg -n "bg-(gray|slate|zinc|neutral|stone|red|green|blue|amber|yellow)-\d{2,3}" src` and fix each hit or convert it to the closest semantic token.

Legitimate exceptions (canvas overlays, third-party embeds, brand-locked
imagery) must be annotated inline:

```tsx
// design-token-exception: image canvas needs literal #FFFFFF
```

## Enforcement

- `eslint.config.js` has a `no-restricted-syntax` rule that warns on raw
  color utilities and hex literals in `src/**/*.{ts,tsx}` outside the
  allowed exception zones (`src/components/ui/**`, `src/pages/playground/**`).
- CI does not block on this warning (yet); reviewers block on it in PRs.
- Every new component under `src/components/**` must consume tokens; no
  new component may introduce raw color classes without an exception
  comment referencing this ADR.

## Consequences

- Positive: theming (Wave M accent picker, light/dark, high-contrast,
  forced-colors) works uniformly.
- Positive: brand refresh becomes a `:root` edit, not a codebase sweep.
- Negative: contributors must learn the token vocabulary before shipping
  visual work. Mitigated by ADR-0001 and the playground routes.
