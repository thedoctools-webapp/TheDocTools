# ADR 0001 | Design Token Contract

Status: Accepted | 2026-07-09

## Context

DocTools has 144 pages and 380+ tools. Prior audits found 80+ hardcoded color
leaks (`text-white`, `bg-white/40`, raw hex) that bypass theming and drift
across dark mode. Only color tokens existed | no shared scales for spacing,
radius, shadow, motion, or z-index. Every engineer reinvented values.

## Decision

The single source of truth for design values lives in `src/index.css` under
`:root` (with a `.dark` override block) and is exposed to Tailwind via
`tailwind.config.ts` `theme.extend`.

Contract categories:

- Colors | HSL triplets, semantic names (`--primary`, `--role-document`).
- Spacing | 4pt scale, `--space-1` through `--space-16`.
- Radius | `--radius-sm|md|lg|xl` and the legacy `--radius`.
- Shadow | `--shadow-xs|sm|md|lg|glow|focus`.
- Motion | `--duration-fast|base|slow`, `--ease-apple`, `--ease-out-expo`, `--ease-in-out`.
- Z-index | `--z-dropdown|sticky|drawer|modal|toast|tooltip`.

Components consume tokens through Tailwind utilities (`bg-primary`,
`shadow-elevated`, `duration-base`, `z-modal`) | never through raw color
utilities or arbitrary values.

## Exceptions

Two zones are allowed to reference raw colors:

1. `src/components/ui/**` | shadcn primitives that internally implement the
   token layer (e.g. `bg-black/80` on Dialog overlay).
2. `src/pages/playground/**` | literal CSS demos (Glassmorphism, CssGrid,
   Flexbox) where the hardcoded value IS the lesson being demonstrated.

Image-canvas overlays (`ImageCropper`) may use `bg-white/40` for canvas
guides. Comment the line with `// design-token-exception: canvas overlay`.

## Consequences

- New code MUST use tokens. Enforced by lint sweep in future phases.
- Adding a new visual value MUST first extend the token layer, then be
  consumed via Tailwind utility.
- Dark mode ships for free on any token-based component.
- Onboarding a new engineer requires reading this ADR and `src/index.css`.
