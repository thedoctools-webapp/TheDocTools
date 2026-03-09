

# Ultra-Modern Theme Switcher Redesign

## Problems to Fix
1. The current ThemeSwitcher is a plain list in a small popover — feels dated
2. Dark mode toggle is a separate button, fragmenting the UX
3. No visual preview of what each theme looks like
4. No secondary color or gradient shown per theme
5. The "Dark Tech" theme color swatch shows green (#22C55E) but the actual primary is cyan — misleading

## Redesign Plan

### Unified Theme Panel (`ThemeSwitcher.tsx` — full rewrite)
Merge the **theme palette picker** and **dark mode toggle** into one polished popover panel:

**Layout:**
- Header: "Appearance" title with a sun/moon toggle pill on the right for dark mode
- Theme grid: 2-column grid of theme cards (not a list)
- Each card shows:
  - A mini gradient preview bar (primary → secondary colors)
  - Theme name
  - Checkmark icon on selected theme
  - Subtle glow border matching the theme color on hover
- Animated selection with framer-motion `layoutId`

**Theme data fix:**
- `dark-tech` color corrected to `#06B6D4` (cyan, matching its actual `--primary`)
- Add secondary colors for gradient previews:
  - default: `#F87171` → `#EF4444`
  - ocean: `#38BDF8` → `#2563EB`  
  - purple: `#A78BFA` → `#7C3AED`
  - sunset: `#FDBA74` → `#F97316`
  - dark-tech: `#06B6D4` → `#22C55E`

**Dark mode toggle pill:**
- Inline segmented control with Sun/Moon icons
- Smooth sliding indicator using framer-motion

### Remove standalone `DarkModeToggle` from Header
Since dark mode is now inside the unified panel, remove the separate `DarkModeToggle` button from `Header.tsx` (both desktop and mobile sections).

### Files to Modify
1. **`src/components/ThemeSwitcher.tsx`** — full rewrite with unified panel
2. **`src/components/Header.tsx`** — remove `DarkModeToggle` import and usage (lines ~86, ~98-99)

### No changes needed to:
- `useAppTheme.ts` — hook logic is fine
- `DarkModeToggle.tsx` — keep file but it's no longer used in header
- `index.css` — theme variables are correct

