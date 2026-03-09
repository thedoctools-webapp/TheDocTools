

# Batch 1: SEO/Tracking Wiring + Mega Menu

ToolPageLayout already has SEO + tracking wired up (SEOHead, JSON-LD, trackToolUsage). That part is done. The main work is building the **mega menu** in the Footer matching the reference image layout.

## What's Already Done
- `ToolPageLayout.tsx` already renders `<SEOHead>` with JSON-LD structured data and calls `trackToolUsage()` on mount
- `seoConfig.ts` has metadata for all 37+ tools
- All tool pages use `ToolPageLayout`

## What Needs Building: Footer Mega Menu

The reference image shows a **categorized tool directory** in the footer with 6 columns matching the tool categories, plus a "PDF Intelligence" section. Each tool has a colored icon + label, organized under uppercase category headings.

### Implementation

**1. New component: `src/components/FooterToolsMenu.tsx`**
- Renders a full-width section above the existing footer content
- Uses `categories` from `toolCategories.ts` to render columns
- Layout: CSS grid, 6 columns on desktop (matching reference: Organize PDF, Optimize PDF, Convert to PDF, Convert from PDF, Edit PDF, PDF Security), with Image Tools below or as a 7th section
- Each tool: small colored icon + linked title (same icon/color from `toolCategories.ts`)
- Add a "PDF Intelligence" subsection under Optimize with a "Translate PDF" link (matching reference)
- Responsive: collapses to 2-3 columns on tablet, 1 column on mobile

**2. Update `src/components/Footer.tsx`**
- Import and render `FooterToolsMenu` above the existing footer links grid
- Remove the hardcoded "POPULAR TOOLS" column (replaced by the full mega menu)

**3. Update Header mega menu to match reference style**
- Current header dropdown is 3-4 columns, 750-900px wide
- Expand to show all 7 categories in a wider layout (6 columns for PDF tools, Image Tools as a separate row or column)
- Each tool entry: colored icon from `toolCategories.ts` + title text
- Match the reference's clean, spacious layout with uppercase category headers

### No new dependencies needed. No database changes.

