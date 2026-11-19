# Site-wide responsive audit and fix plan (home page first)

## What the audit found

Checked the home page at phone (390px), tablet (820px) and desktop (1280px) widths, on a fresh load and while scrolling.

### 1. Blank screens on phone when scrolling (main issue)
- The five sections under the top cards (featured tools, canvas, how it works, why DocTools, use cases) fade in only once a set share of each section is on screen.
- On a phone the featured tools section is about 5,600px tall. That share is about 850px, more than the whole screen, so the section **never appears**. The visitor sees an empty screen for several swipes.
- The other faded sections also start out invisible and show up late, which leaves dark gaps on the first scroll.
- "Popular today" also starts dim on the first swipe because of its own fade.

### 2. The phone home page is far too long
- Phone page: about 70,000px tall (tablet 29,800px, desktop 22,100px).
- The full tool list near the bottom is about 55,000px on a phone, because it shows every tool at once.

### 3. Numbers and claims that don't add up
- The top of the page says "355+ tools", but the "Browse categories" counts add up to only 267.
- "Trusted by 50,000+ professionals" appears on the home page and the pricing page with nothing to back it up.

### 4. Desktop and tablet
- Desktop: there is a large empty gap in the top card between the subtitle and the search box.
- Tablet: the layout holds up, with no sideways scrolling. It gets the same late fade-ins as the phone, just less severe.
- No page crashes or sideways scrolling at any width.

## Current tool numbers
- 355 tools in the catalog: **351 work fully**, 4 work with stated limits, 0 are placeholders.
- 126 tools run on the new shared setup. 229 are still waiting to move.
- 95 tools have their downloaded files checked automatically.

## Fix plan

### Phase A | Home page fixes (do first)
1. Make sections appear as soon as any part of them is on screen. Show them right away on phones and skip the fade there. Keep a short fade on tablet and desktop.
2. Remove the fade from "Popular today" and the other top cards after the first one.
3. Shorten the phone home page:
   - Show about 8 tools per category with a "View all" link.
   - Load the full tool list in pages with a "Show more" button instead of all 355 at once.
4. Make the category counts add up to the catalog total, or show only the main groups with correct counts. Fix the "355+" wording to match.
5. Remove the "50,000+ professionals" line, or swap in a claim that can be shown to be true.
6. Tighten the empty space in the top card on desktop.
7. Re-check phone, tablet and desktop in light and dark themes, scrolling down from a fresh load. Pass when there are no blank screens and no sideways scrolling.

### Phase B | All tool pages at phone, tablet and desktop widths
1. Run an automatic browser check on every tool page at all three widths and both themes. It looks for sideways scrolling, overlapping or cut-off controls, tap targets under 44px, empty gaps, and errors.
2. Fix what it finds, grouped by the shared layout behind each tool, so one fix covers many tools.
3. Save a visual report with the pages that fail.

### Phase C | Remaining tool moves (from the previous plan)
- Move the remaining 229 tools to the shared setup in groups, in this order:
  - Converters (unit, length, weight, temperature and the other unit converters)
  - Generators (QR code, barcode, colors, gradients, CSS)
  - Remaining text tools
  - Remaining image and document tools
- Each group gets tests, a browser check and a download check.
- Grow the automatic download checks from 95 tools toward full coverage.

### Phase D | Other open tasks carried over
- Finish the reviewed cleanup: remove unused files and data, and merge admin pages.
- Polish the pricing, sign-in and account pages.
- Speed test of the top 40 pages on the live site after publishing.
- Two-factor email alerts and passkeys.

### Waiting on you
- Admin page tests, admin tool editing tests, and checks for each account role: these need two-factor set up on the admin account.
- Payments: these stay unconnected until you choose a payment provider.

## Technical notes
- The home page blank comes from the `Reveal` wrapper (`viewport amount: 0.15` on very tall sections). Switch to `amount: 0` with a `margin` offset, render plainly below 768px or when reduced motion is on, and drop the delays inside `SteelBento`.
- Home category counts come from `toolCategories` groupings. Recompute them from the registry and catalog so the total matches.
- The tool list uses incremental rendering (a "Show more" button) to cut phone page height and first-render cost.
