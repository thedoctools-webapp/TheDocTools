# DocTools | Phase 2 design system

## Scope and compatibility

Refine the existing steel identity, shared primitives and templates. Do not replace engines, tool settings, validation, downloads, routes or metadata. Keep the existing library stack; no new dependencies. Work Sans and JetBrains Mono remain until the owner answers the typography choice. No publishing, database, authentication or access-policy changes are part of this work.

## Color and themes

All component colors read semantic HSL channel variables in `src/index.css`. Light is paper and steel; dark is layered steel, not pure black. `background`, `surface`, `card`, `popover`, `foreground`, `muted-foreground`, `border`, `input`, `primary` and paired foregrounds control appearance. Status and role tokens retain their separate meaning. Secondary text uses the same readable tone as muted text in light mode. Gradients read the current primary instead of a fixed blue.

The existing next-themes provider supports light, dark and system. Existing saved preferences are retained. New visitors follow their system setting. The theme menu offers all three choices, uses Radix keyboard handling and preserves its footprint before mounting. Changes disable theme transitions to avoid unwanted flashing animations; initial rendering still needs browser verification.

## Typography and layout

Body: Work Sans, system fallback, relaxed paragraphs. Headings: JetBrains Mono with controlled line height. Technical content keeps monospace. Responsive display size is 2.25 to 3.75rem, rather than an oversized fixed headline. Cards use 14px titles and body descriptions, with a three-line preview.

Spacing follows the existing 4px scale. Layout tokens: page 80rem, workspace 64rem, reading 48rem, gutter 1 to 2rem, section 2.5 to 4rem. `page-container` and `content-section` supply reusable layout rules. Existing width-specific templates remain intact. Breakpoints retain Tailwind defaults: 640, 768, 1024, 1280 and 1536px. Check the nine viewport sizes in the brief.

## Component specifications

- Buttons: primary, secondary, outline, ghost, destructive and link; icon sizes already supported. Default and icon targets are 44px. Small controls remain 44px on phones and 36px on larger screens. Loading and disabled behavior unchanged.
- Inputs and textareas: consistent medium radius, semantic backgrounds, visible focus rings, readable mobile font size, disabled state preserved.
- Cards: existing surface, raised, floating, interactive and flat variants retained, using defined elevation tokens. Reduced visual lift and shadow. Tool links share `tool-card`, equal-height layout, explicit free label where no existing AI cost applies, and a visible direction icon. Editorial catalogue flags do not claim measured popularity or new launch dates.
- Tabs: foreground text on muted backgrounds rather than faint inactive text. Keyboard interaction stays Radix-owned.
- Uploads: per-tool formats, sizes, limits and validation remain unchanged. Legacy hints get unique IDs and errors announce themselves. Shared ToolShell places its native file chooser outside the button-like drop zone to avoid nested interactive controls.
- Navigation: mobile menu remains reachable below the desktop breakpoint, active pages are identified, and close targets are 44px. Existing destinations unchanged.
- Tool workspace: existing ToolPageLayout and UtilityToolLayout retained with consistent mobile spacing and main landmark. Metadata builders remain unchanged.

## Motion and accessibility

Retain reduced-motion rules, existing focus indicators and Radix dialog/menu behavior. Tool cards no longer depend on entrance or lift animation. Shadows are restrained. Replace simulated visitor counters with factual product guidance; do not invent usage or health status.

## Verification and outstanding scope

Verification results belong in `docs/audits/phase2-design-verification-2026-12-23.md`. Do not infer complete WCAG conformance or real-device results from automated checks. All-tool processing and output verification remains separate from route-level visual checks. Page-specific heading and authentication-link issues from Phase 1 still need review.
