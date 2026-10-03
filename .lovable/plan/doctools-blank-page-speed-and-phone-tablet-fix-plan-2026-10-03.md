# DocTools | Blank page, speed and phone/tablet fix plan

## What the audit found

Screenshots taken on phone (390px) and tablet (768px) for home, All tools, Compress PDF, Merge PDF, Image Compressor, Pricing, Sign in, Blog, Word Counter and JSON Formatter. The live site was timed on a phone as well.

- **Live site is fast:** pages show content in 0.1-0.3s and the home page finishes loading in under 3s. Slowness happens mostly the first time a tool is opened, while its engine downloads.
- **Blank page causes found:**
  1. When the site is updated, a page left open tries to load files that no longer exist. Today's recovery only catches one kind of failure. The most common kind ("could not load module" during navigation) is missed, so the screen goes blank.
  2. Eight start-up services (error reporting, analytics, monitoring, language, schema check, web vitals, diagnostics, crash reporting) all run before the first screen is drawn. On slow phones this delays or blocks the first paint.
  3. When a page fails to load, the error screen is plain and doesn't match the site's look. Some failures show nothing at all.
- **Blog:** takes about 6s to say "No posts yet". The empty state is a dead end.
- **Pricing:** says "380+ tools" (actual is 354). A large empty gap sits under the Monthly/Yearly switch on phones.
- **Tool pages:** "What's next", how-to and FAQ fill the same column as the tool. On phones, the result is hard to find after processing.
- **Requests:** each page loads 180-245 small files in preview. Tool pages load the most.
- **Tablet:** layouts hold up well. Only some cards get very wide at 768px.

## Phase 1 | Stop blank pages
- Catch every kind of "file missing after update" failure (navigation imports, preload errors, unhandled promise failures). Reload once, then show a branded "New version available | Reload" card instead of a blank screen.
- Add a branded fallback screen for any page crash, with Reload and Go home buttons.
- Show a page skeleton (not an empty screen) while each page loads.

## Phase 2 | Faster start-up
- Draw the first screen first. Move analytics, monitoring, crash reporting, schema check and diagnostics to run after the page is idle.
- Load the language setup only when a non-English language is chosen.
- Preload a tool's engine when someone hovers over or taps its card, so the tool opens instantly.
- Cut tool-page file count by grouping small shared pieces (without manual bundle splitting, which is prohibited).

## Phase 3 | Tool page layout (finishes the phone redesign)
- Order: tool, then result, then collapsible "How to use", "FAQ" and "Related tools" (closed by default on phones, open on desktop).
- After processing, scroll the result and download button into view.

## Phase 4 | Page fixes
- Blog: show the empty state instantly (no 6s wait) and link to popular tools and guides.
- Pricing: use the live tool count. Remove the empty gap on phones.
- Tablet: cap card widths and use two columns at 768px.

## Phase 5 | Verify on every device
- Automated screenshot and speed run on phone, tablet and desktop for the top 40 pages, on the preview and the live site.
- Pass bar: content visible under 1.5s on the live site, no blank screens, no page errors.
- Simulate an update with an old tab open to confirm the reload card appears instead of a blank page.

## Phase 6 | Continue the main plan
- Merge duplicate tools, then batch mode for PDF tools, then new tools.

## Technical notes
- Recovery: handle `vite:preloadError` and `unhandledrejection` matching dynamic-import failures. Keep a sessionStorage guard with a timestamp so it can't loop. Wrap route-level `lazy()` in a retry-once helper.
- Boot: defer installers in main.tsx through requestIdleCallback after the first render. initI18n becomes lazy.
- Prefetch: on pointerenter/touchstart of a ToolCard, call the route's import().
- Tool page sections use Collapsible from the existing ui kit, controlled by the useIsMobile breakpoint.
