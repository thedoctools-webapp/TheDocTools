# DocTools | source, architecture, dependency and build audit

Read-only audit of `/dev-server`. No project file was changed; all scratch files are in `/tmp/audit-code/`.
Every number below comes from a command run during this audit. Items I could not check are listed in "Not verified" at the end.

**Headline:** no P0 found. No public tool page sends file content off the device. The main risks are in the build and CI chain (a stale `package-lock.json` that npm refuses to use, a type check that probably checks nothing), an initial bundle that eagerly carries all 355 tool configs, and about 210 source files that nothing imports.

---

## 1. Architecture inventory

### 1.1 Files and lines per area

"Code lines" counts `.ts .tsx .js .jsx .mjs .cjs .sql .css .py .go .rb .php .sh` only, so areas made of Markdown, YAML or JSON show 0.

| Area | Files | Code lines | Note |
|---|---:|---:|---|
| `src/` (total) | 2,101 | 181,483 | |
| `src/pages` | 224 | 41,176 | 67 top-level, 74 `admin/`, 13 `dash/`, 14 `marketing/` and others |
| `src/components` | 227 | 19,959 | |
| `src/hooks` | 86 | 8,130 | |
| `src/lib` | 123 | 13,098 | |
| `src/tools` | 1,367 | 69,530 | 355 tool folders plus `shared/` (169 files), `shell/` (3), `text/` (3) |
| `src/integrations` | 4 | 21,995 | 21,780 of these are the generated `supabase/types.ts` |
| `src/contexts` | 3 | 460 | |
| `src/workers` | 3 | 294 | |
| `supabase/functions` | 223 | 27,106 | 113 function folders plus `_shared/` |
| `supabase/migrations` | 172 | 21,526 | |
| `scripts` | 39 | 5,290 | |
| `tests` | 93 | 1,026 | 17 e2e specs, 3 k6 load scripts, fixtures, saved reports |
| `extension` / `extension-firefox` | 4 / 5 | 109 / 122 | sign-in popup only |
| `sdks` | 39 | 1,378 | android, cli, expo, flutter, go, maui, node, python, swift, typescript |
| `ops` | 7 | 0 | dashboards, log-drain, slo, status (config and docs) |
| `drizzle` | 104 | 4,289 | 52 migration folders; `drizzle/schema.ts` is a generated blank file |
| `docs` | 238 | 0 | Markdown and JSON |
| `public` | 72 | 553 | 23 MB `public/ocr`, 27 MB `public/fonts` |

The repository tracks 3,141 files.

### 1.2 Routing

- All routes are declared in `src/App.tsx` (669 lines) with `BrowserRouter` and `<Routes>`. There is no data router.
- `src/App.tsx` contains 252 `<Route` elements: 251 hand-written plus one `.map()` line that expands to 355 registry tool routes. That gives about 606 routes at runtime.
- 27 of the hand-written routes are legacy slugs that redirect to `/tools` (`<Navigate to="/tools" replace />`).
- There are 221 `lazy()` calls in `src/App.tsx`; only `pages/Index` is eager.
- Guards: 72 routes use `<AdminRoute>`, 35 `<ProtectedRoute>`, 24 `<RequirePermission>`.
- `src/routes/manifest.ts` (5 entries) is scaffolding that nothing imports.

### 1.3 How the registry feeds routes

- `src/tools/registry.ts` (774 lines) statically imports 355 `tool.config.ts` files and pairs each with a lazy `import("./<slug>/Tool")`.
- It exports `toolRoutes` (`src/tools/registry.ts:737`), consumed in `src/App.tsx` as `toolRoutes.map((r) => ({ path: r.path, Component: lazy(r.load) }))`.
- The same file exports the menu, search index, sitemap entries and QA data.
- `src/lib/routePreload.ts` registers each registry loader and also globs `../pages/**/*.tsx`.

### 1.4 Registry versus legacy tool pages

| Check | Result |
|---|---|
| Registry entries | 355 |
| Folders with `tool.config.ts` / `Tool.tsx` / `engine.ts` | 355 / 355 / 353 |
| Tools without an engine | `speech-to-text`, `text-to-speech` (browser speech APIs) |
| Folders with a config but missing from the registry | 0 |
| Duplicate slugs | 0 |
| Legacy tool pages under `src/pages` | 0 found |

`src/pages` now holds only app, admin, marketing and hub pages (judged by file names and by which files `src/App.tsx` imports). The `src/pages` glob in `routePreload` therefore no longer matches any tool; it only pulls in `src/pages/hubs/GlossaryHub.tsx`, which has no route.

### 1.5 Providers and state

- `src/main.tsx`: `HelmetProvider` > `ThemeProvider` > `PreferencesProvider` > `MotionConfig` > `App`.
- `src/App.tsx`: `QueryClientProvider` > `TooltipProvider` > router > `AuthProvider` > `TenantProvider` > `RouteErrorBoundary scope="app-routes"`.
- App-level contexts: `AuthContext`, `TenantContext`, `PreferencesContext`. The other `createContext` calls are shadcn primitives and one unused shell.
- Server state uses TanStack Query (staleTime 60 s, retry 1, global error hooks that emit analytics events).
- There is no Redux, Zustand or similar. Three hand-written stores use `useSyncExternalStore`: `src/workspace/canvasStore.ts`, `src/lib/jobStore.ts`, `src/lib/toolAnnouncer.ts`.

### 1.6 Web Workers

| Worker | Started from | Status |
|---|---|---|
| `src/workers/convert-engine.worker.ts` (51 lines) | `src/tools/shared/engineWorker.ts:16` | live |
| `src/workers/regex-evaluator.worker.ts` (10 lines) | `src/tools/shared/regexWorker.ts:11` | live |
| `src/workers/heavyTask.worker.ts` (233 lines) | `src/hooks/useHeavyTaskWorker.ts:11` | dead: the hook is not imported anywhere |

PDF.js and Tesseract run their own workers from local assets (`src/tools/shared/pdfText.ts:27-29`, `src/tools/ocr-pdf/tesseractRuntime.ts:9-11`). `vite.config.ts` sets `worker.format: "es"`.

### 1.7 Error handling, logging and monitoring

- `src/lib/errorReporter.ts`: window handlers that call the `report_client_error` RPC and emit a `client.error` event.
- `src/lib/logger.ts`: structured logger; warn and above are inserted into `error_reports`; it installs its own window handlers.
- `src/lib/sentry.ts`: a third set of window handlers; mirrors to `errorReporter` and posts to Sentry only if `VITE_SENTRY_DSN` is set.
- `src/lib/monitoring/` (breaker, OTel-style telemetry, schema validator), `src/lib/diagnostics`, `src/lib/webVitals.ts`.
- `src/exceptions/` (9 files: exception classes, scrub filter, problem responses, `UIErrorBoundary`) and `src/components/RouteErrorBoundary.tsx`.
- `src/tools/shared/safeLog.ts` strips error messages to stack frames before a tool logs.
- `src/main.tsx` also handles stale-chunk recovery (one reload, then an update card).

---

## 2. Data flow and trust boundaries

### 2.1 Browser to backend

- One Supabase client, `src/integrations/supabase/client.ts`, with the session persisted through `brokeredPreviewStorage()` (localStorage).
- 62 `supabase.functions.invoke(...)` calls, covering about 53 function names (auth, OAuth, admin, AI, billing, compliance, webhooks).
- 23 references to `/functions/v1/...` used with raw `fetch` or `sendBeacon`: `ai-chat`, `ai-run`, `ai-gateway`, `ai-agent-resume`, `track`, `track-ingest`, `analytics-ingest`, `web-vitals-ingest`, `rest-v1`, `audit-export`, `siem-stream`, `scim-v2`, `execution-run/.../logs/stream`, and the file download base.
- No `service_role` reference exists in `src/`.

### 2.2 Every place where file content can leave the browser

| # | Location | Mechanism | Feature | Reachable in the app? | Used by a public tool page? |
|---|---|---|---|---|---|
| 1 | `src/hooks/admin/useToolCatalog.ts:164-171` | `supabase.storage.from("tool-screenshots").upload(path, file)` | Admin tool catalogue screenshot (`src/pages/admin/AdminToolCatalog.tsx:80`, behind `AdminRoute`) | Yes | No |
| 2 | `src/lib/files/client.ts:29-45, 47-66` | `XMLHttpRequest` PUT of the `File` to a signed URL from `file-upload-init` | File Platform (`uploadFile`, `uploadNewVersion`) | No: only tests import `src/lib/files/*`, `src/hooks/useFileAssets.ts` and `src/components/files/FileUploader.tsx` | No |
| 3 | `src/hooks/useAiRun.ts:42-57`, `src/pages/Assistant.tsx:17`, `src/lib/ai/gateway.ts:62` | JSON `fetch` with message text | AI summarise, assistant, admin AI pages (sign-in required) | Yes | No. It sends text the user types or pastes, not a file body |

- That is the only `.storage...upload` call in `src/`. There is no `new FormData` anywhere in `src/`.
- The `sendBeacon` calls (`src/lib/analytics.ts:47`, `src/lib/analytics/track.ts:57`, `src/lib/webVitals.ts:66`, `src/lib/tracking/index.ts:145`) send JSON event batches, not file bodies.

**Public tool pages.** In `src/tools/` (non-test code):
- There are no imports of the Supabase client, `@/lib/files` or the AI modules.
- The only real `fetch(` is `src/tools/shared/pdfFonts.ts:37`, which loads bundled fonts from the app's own origin. The other matches are generated code strings in `curl-to-fetch` and `http-request-builder`.
- There is no WebSocket, EventSource, XHR or `sendBeacon`.

Every tool page does reach the Supabase client and the analytics module through shared layout code:
- `Tool.tsx` → `shell/ToolShell.tsx` → `lib/logger.ts` → Supabase client.
- `Tool.tsx` → `ToolShell` → `ToolPageShell` → `ToolPageLayout` → `useTrackFunnel` → `lib/funnel.ts` → `lib/analytics.ts`.

What travels on those paths is metadata: tool slug, file count, byte counts, durations (`src/lib/funnel.ts:28-37`) and stack frames with the message removed (`src/tools/shell/ToolShell.tsx:154-156`, `src/tools/shared/safeLog.ts`). See risk R6 for the one gap.

Three tools declare an outside service in their config:
- `font-pairing-visualizer`: loads Google Fonts.
- `speech-to-text`: browser speech recognition, which the browser vendor may process online.
- `text-to-speech`: online voices send the text to the voice provider.

**Local persistence.** `src/workspace/canvasStore.ts:88` writes dropped file bytes to IndexedDB (`idb-keyval`). This is used by `/workspace` and by the landing-page `CanvasBay`. The bytes stay on the device but outlive the tab. `src/pages/dash/CanvasSessions.tsx:44` inserts only a name and an empty tab list to the backend.

### 2.3 External hosts referenced in `src/` (non-test)

| Host | Use | Loaded at runtime? |
|---|---|---|
| `lwplvpprnsbsytdljmwu.supabase.co` (hard-coded 4 times, plus env-based URLs) | Backend | Yes |
| `fonts.googleapis.com`, `fonts.gstatic.com` | `src/tools/font-pairing-visualizer/engine.ts:44` and `Tool.tsx:20` inject a stylesheet link; `src/components/seo/PreloadCriticalAssets.tsx:24-25` is not imported | Yes, on that one tool |
| `images.unsplash.com` | `src/pages/Blog.tsx:15` fallback image | Yes, on the blog |
| Sentry host | `src/lib/sentry.ts`, only if `VITE_SENTRY_DSN` is set | Conditional |
| `thedoctools.lovable.app` | Canonical and SEO URLs | No (links) |
| `schema.org`, `wikipedia.org`, `wikidata.org`, `w3.org`, `openxmlformats.org`, `ns.adobe.com`, `purl.org`, `iso.org` | JSON-LD and XML namespace strings | No |
| `api.doctools.dev`, `errors.doctools.app`, `example.com` variants, `hooks.slack.com`, `http-intake.logs.datadoghq.com`, `github.com`, `addons.mozilla.org`, `auth.expo.io` | Docs, placeholders, problem-type URIs | No |

**CDN use at runtime:** none for scripts. PDF.js worker, Tesseract core and language data, HarfBuzz WASM and Noto fonts are served from `public/`. App fonts come from `@fontsource` through `src/styles/fonts.css`. `index.html` loads no external script; it preconnects to the Supabase host and uses a `storage.googleapis.com` image for the social preview. Google Fonts on the one tool above is the only third-party stylesheet.

---

## 3. Code quality

### 3.1 Largest files in `src/` (top 30 by lines)

| Lines | File |
|---:|---|
| 21,780 | `src/integrations/supabase/types.ts` (generated) |
| 7,779 | `src/tools/password-generator/words.ts` (word list) |
| 1,383 | `src/seo/registry/tools.ts` |
| 829 | `src/lib/cs/data.ts` |
| 797 | `src/pages/admin/authz/AuthzPage.tsx` |
| 774 | `src/tools/registry.ts` |
| 736 | `src/pages/admin/CategoriesAdmin.tsx` |
| 683 | `src/seo/toolContent.ts` |
| 669 | `src/App.tsx` |
| 649 | `src/pages/WebhookPlatform.tsx` |
| 649 | `src/index.css` |
| 638 | `src/pages/admin/AdminToolPlatform.tsx` |
| 638 | `src/lib/toolCategories.ts` |
| 637 | `src/components/ui/sidebar.tsx` |
| 635 | `src/tools/shared/pixelImage.ts` |
| 596 | `src/pages/admin/AdminExecutionEngine.tsx` |
| 575 | `src/pages/AllTools.tsx` |
| 550 | `src/pages/admin/AdminCms.tsx` |
| 546 | `src/pages/admin/AdminToolCatalog.tsx` |
| 489 | `src/pages/admin/MarketplaceModeration.tsx` |
| 486 | `src/lib/cs/types.ts` |
| 442 | `src/pages/admin/AdminToolAiOps.tsx` |
| 421 | `src/hooks/admin/useAuthz.ts` |
| 416 | `src/components/MegaMenu.tsx` |
| 413 | `src/pages/admin/directory/WebhooksPage.tsx` |
| 413 | `src/lib/crm/index.ts` |
| 409 | `src/pages/admin/AdminEnterprise.tsx` |
| 404 | `src/lib/monitoring/otel/telemetry.ts` |
| 401 | `src/pages/admin/AdminCompliance.tsx` |
| 399 | `src/pages/developer/ChromeExtensionAndEmbed.tsx` |

Outside `src/`: `scripts/audit-tools-output.mjs` 986, `supabase/functions/admin-directory/index.ts` 661, `_shared/payments/adapters/paypal.ts` 605, `scim-v2/index.ts` 601.

### 3.2 Pattern counts in `src/` (ripgrep)

| Pattern | Count | Note |
|---|---:|---|
| `as any` | 149 | pages 80, lib 27, hooks 23, components 13, tools 6. Top: `src/lib/compliance/index.ts` 17, `src/pages/Checkout.tsx` 12, `src/hooks/usePipelines.ts` 9 |
| `: any` | 121 | pages 85, hooks 14, components 12 |
| `as never` / `as unknown as` | 107 / 174 | often used to get past the generated database types |
| `@ts-ignore` / `@ts-nocheck` | 0 / 0 | |
| `@ts-expect-error` | 2 | `src/components/MegaMenu.tsx:303`, one test |
| `eslint-disable` | 43 | 23 `react-hooks/exhaustive-deps`, 8 `no-explicit-any`, 3 `no-control-regex`, 3 `no-console` |
| `console.log(` | 1 | inside a generated code string, `src/tools/curl-to-fetch/engine.ts:121` |
| `console.warn/error/info/debug(` | 18 | |
| `eval(` | 0 | |
| `new Function(` | 1 | test only, `src/tools/shared/jsCode.test.ts:10` |
| `TODO/FIXME/HACK` | 3 | |
| `Math.random(` | 7 | |
| `supabase/functions`: `as any` / `: any` | 47 / 143 | |

### 3.3 `dangerouslySetInnerHTML` (4)

| Location | Input | Sanitised? |
|---|---|---|
| `src/tools/markdown-preview/Tool.tsx:33` | User Markdown rendered to HTML | Yes: DOMPurify with forbidden tags and attributes (`src/tools/markdown-preview/engine.ts:22`) |
| `src/components/ui/chart.tsx:70` | CSS built from chart config colours (shadcn) | Not sanitised; developer-supplied values |
| `src/components/navigation/AutoBreadcrumbs.tsx:148` | `JSON.stringify(schema)` in a JSON-LD script | Not escaped for `</script>`; the input is route and registry data |
| `src/components/marketing/sections/FAQ.tsx:69` | `JSON.stringify(schema)` from props | Same; this component is not imported anywhere |

### 3.4 `innerHTML =` (2)

`src/main.tsx:58` and `src/main.tsx:101`, both static strings with no user input. Also `src/lib/documentPicture.ts:31` sets `iframe.srcdoc` with document HTML inside a `sandbox="allow-same-origin"` frame, so scripts cannot run.

### 3.5 Browser storage

No access token is written by app code. The Supabase session (access and refresh tokens) lives in localStorage through the generated client, which is the library default.

Other keys:
- Preferences, locale, favourites, recent tools, recent searches (`src/hooks/useToolSearch.ts:118`), dismiss flags, telemetry consent.
- A trusted-device id (`src/components/settings/MfaExtras.tsx:32-35`).
- Session ids for analytics, correlation, web vitals and tracing (sessionStorage).

I found no email, name or document content stored. Recent search strings are the only free text the user types.

### 3.6 `URL.createObjectURL`

23 create calls and 23 revoke calls across 22 files; every file that creates also revokes. I compared counts per file and did not trace each code path.

### 3.7 Redirect candidates

| Location | Behaviour | Assessment |
|---|---|---|
| `src/pages/settings/TwoFactor.tsx:25, 89, 168` | `next` is read from the query with no validation, then passed to `navigate(next)` and `<Link to={next}>` | Candidate. The installed react-router (7.18.6) renders an absolute `to` as an external link (`chunk-YDNE64FV.mjs:1116-1144`). A crafted `/settings/two-factor?next=https://…` gives a "Continue" button that leaves the site. Whether a `javascript:` value is blocked by `Link` was not tested |
| `src/pages/marketplace/ListingDetail.tsx:101-107` | `window.open(launchUrl, "_blank", "noopener,noreferrer")`, where `launch_url` comes from listing metadata | Candidate. The scheme is not checked |
| `src/pages/Login.tsx:22-24`, `src/pages/Register.tsx:25-26` | `next` must start with `/` and not `//` | Safe |
| `src/pages/OAuthAuthorize.tsx:42, 99-113` | `redirect_uri` is checked against the app's registered list before any redirect; `decide` returns if `!app` | Acceptable on the client; the server must enforce the same |
| `src/pages/OAuthConsent.tsx:50, 80` | Redirects to a URL returned by the authorisation server | Server-trusted |

### 3.8 Duplicated files

- Exact duplicates (md5, larger than 200 bytes): two groups. Five identical `engine.ts` files (`bulk-pdf-compression`, `compress-images-pdf`, `compress-pdf`, `optimize-pdf`, `reduce-pdf-resolution`) and three (`clean-pdf`, `remove-hidden-data`, `remove-unused-objects`). These are thin re-exports of a shared engine.
- Structural duplicates (identifiers, strings and numbers normalised): 134 of 355 `Tool.tsx` files fall into 35 identical shapes, the largest being 29 files of about 17 lines. 69 of 353 `engine.ts` files fall into 21 shapes. All are short wrappers of 3 to 28 lines, which is the intended pattern, but it is boilerplate that a config-driven loader could remove.
- `supabase/functions/_shared` has `cron-auth.ts` and `cronAuth.ts`, and `log.ts` and `logger.ts`.

### 3.9 Files not imported anywhere

Two methods, which agree closely:

- **knip 5** (config in `/tmp`, entries `src/main.tsx`, all test files, `scripts/**`, `vite.config.ts`): 207 unused files, 329 unused exports, 238 unused exported types.
- **My import-graph script** (`/tmp/audit-code/graph.mjs`; entries `src/main.tsx` plus every page; follows static imports, dynamic `import()` and `new URL(..., import.meta.url)`): 228 non-test files unreachable, 19,858 lines. 15 of those are imported only by tests. 205 files appear in both lists.

Limits: both are static. Neither sees string-built imports or files used only by tooling outside the entries. My script is regex-based, with 12 unresolved specifiers, all test fixtures. Full lists: `/tmp/audit-code/unreachable.txt` and `/tmp/audit-code/knip-unused-files.txt`.

Notable unreachable code:
- The whole File Platform UI and client: `src/components/files/*` (15), `src/lib/files/*` (9, tests only), and the hooks `useFileAssets`, `useFileVersions`, `useFileSharing`, `useFileSearch`, `useTrash`.
- Modules that `AGENTS.md` describes as the current design: `src/lib/toolCancel.ts`, `src/hooks/useToolRun.ts`, `src/components/ProcessingView.tsx`, `src/components/tool/BatchRunner.tsx`, `BatchModeTabs.tsx`, `BatchQueue.tsx`, `src/lib/batchProcess.ts`.
- Older layouts: `DevToolLayout`, `UtilityToolLayout`, `FileUploadZone`, `DownloadResult*`, `ComingSoonTool`, `src/components/tool/ToolShell.tsx`.
- `src/components/TelemetryConsentBanner.tsx` (see R5).
- `src/lib/tracking/*`, `src/lib/cs/*` (7), `src/lib/mcp/*` (4, consumed by the Vite MCP plugin rather than the app), 9 files in `src/seo/`, 9 in `src/components/seo/`, 17 shadcn primitives.
- 9 tool `engine.ts` files whose `Tool.tsx` goes straight to a shared component (the unit converters and `color-palette-generator`).
- `src/workers/heavyTask.worker.ts`, `src/routes/manifest.ts`, `src/App.css`.
- Two stray screenshots in source: `src/tools/shell/pdf-link-extractor.png` and `pdf-page-size-checker.png`, about 55 KB each.

### 3.10 Circular dependencies

`npx madge@8 --circular --extensions ts,tsx` over `src` processed 2,093 files and found **9** cycles:

1. `seo/registry/tools.ts` ↔ `seo/urls.ts`
2. `tools/shared/pixelImage.ts` ↔ `pixelImageBrowser.ts`
3. `tools/image-watermark-previewer/engine.ts` ↔ `maskBrowser.ts`
4. `tools/shared/renderPages.ts` ↔ `renderPagesBrowser.ts`
5. `tools/shared/compressPdf.ts` ↔ `compressPdfBrowser.ts`
6. `tools/ocr-pdf/engine.ts` ↔ `renderPdfBrowser.ts`
7. `tools/ocr-pdf/engine.ts` ↔ `tesseractRuntime.ts`
8. `tools/redact-pdf/engine.ts` ↔ `renderPagesBrowser.ts`
9. `tools/shared/svgRaster.ts` ↔ `svgRasterBrowser.ts`

My graph, counting static imports only, finds one cycle (number 1). Cycles 2 to 9 pair an engine that lazy-loads its browser half with a browser half that imports back; they are low risk.

---

## 4. Dependency audit

### 4.1 Counts and lockfiles

- `package.json`: **98 dependencies, 38 devDependencies**, 13 `overrides`.
- Three lockfiles are present: `bun.lock`, `bun.lockb` and `package-lock.json`.

| Lockfile | State |
|---|---|
| `bun.lock` | Current. Its specs are identical to `package.json`; all 136 direct packages match what is installed in `node_modules`; 1,051 entries |
| `bun.lockb` | Legacy binary format; still tracked in git, last touched 2025-01-01 |
| `package-lock.json` | Stale (last commit 2026-03-09; `package.json` 2026-12-13). 44 direct packages are missing from it and 15 resolve to different versions |

Version differences between `package-lock.json` and `bun.lock` include:

| Package | `package-lock.json` | `bun.lock` |
|---|---|---|
| `react-router-dom` | 6.30.1 | 7.18.6 |
| `pdfjs-dist` | 3.11.174 | 4.10.38 |
| `zod` | 3.25.76 | 4.6.7 |
| `xlsx` | 0.18.5 | 0.20.3 |
| `@supabase/supabase-js` | 2.98.0 | 2.119.2 |
| `dompurify` | 3.3.2 | 3.5.0 |
| `js-yaml` | 4.1.0 | 4.3.2 |

npm also rejects the manifest outright. `npm audit --package-lock-only`, run on a copy in `/tmp`, fails with `EOVERRIDE: Override for @xmldom/xmldom@^0.8.15 conflicts with direct dependency`. Even so, `.github/workflows/db-checks.yml:38` runs `npm ci` and `playwright.config.ts` starts the dev server with `npm run dev`.

### 4.2 Outdated packages

`bun outdated` on a copy of the manifest and `bun.lock`: **102** direct packages are behind (69 dependencies, 33 devDependencies); **35** are at least one major version behind.

- Runtime majors: `@dnd-kit/sortable` 8→10, `@hookform/resolvers` 3→7, `@simplewebauthn/browser` 13→14, `date-fns` 3→4, `framer-motion` 12→15, `js-yaml` 4→5, `lucide-react` 0.462→1.95, `pdfjs-dist` 4→6, `react` and `react-dom` 18→19, `react-day-picker` 8→10, `react-resizable-panels` 2→4, `recharts` 2→3, `sonner` 1→2, `tailwind-merge` 2→3, `vaul` 0.9→1, `web-vitals` 5→6.
- Dev majors: `vite` 5→8, `vitest` 3→5, `typescript` 5→7, `tailwindcss` 3→4, `eslint` 9→10, `jsdom` 20→31, `happy-dom` 20→21, `@vitejs/plugin-react-swc` 3→4, plus type packages and others.

Full output: `/tmp/audit-code/dep/outdated.txt`.

### 4.3 Known vulnerabilities

`bun audit --json` against `bun.lock`: **91 advisories in 30 packages**: critical 5, high 48, moderate 32, low 6.

I matched each advisory range to the versions actually in the lockfile and checked whether app code imports the package.

- **Shipped to the browser with a vulnerable version: none found.** The flagged `js-yaml` is 4.1.0 under `@eslint/eslintrc`; the app's 4.3.2 is outside every range. The flagged `zod` is 3.25.76 under `chromium-bidi`; the app's 4.6.7 is outside the range.
- **Direct dependency flagged:** `ws` 8.21.3 (high, memory-exhaustion DoS, fixed in 8.23.0). It is pinned by an override and imported nowhere in the repo.
- **Critical:**
  - `vite` 5.4.19: 12 advisories, including "Network-exposed development server permits remote code execution". `vite.config.ts` sets `server.host: "::"`.
  - `vitest` 3.2.4: UI server file read and execute.
  - `tinypool` 1.1.1: 2 advisories.
  - `cross-spawn` 7.0.6: Windows command injection.
- **High, in build, test or lint tooling only:** `rollup` 4.24.0, `postcss` 8.5.6, `happy-dom` 20.14.5, `brace-expansion`, `minimatch`, `picomatch`, `glob`, `nanoid` 3.3.11 and 5.1.5, `browserslist`, `flatted`, `form-data`, `extract-zip`, `basic-ftp`, `parse5`, `source-map-js`.
- **Moderate or low:** `esbuild`, `ajv` 6.12.6, `semver`, `yaml`, `postcss-selector-parser`, `@vitest/mocker`, `@humanfs/node`, `@tootallnate/once`.

CI runs `bun pm audit --audit-level=high || true` (`.github/workflows/ci.yml:53`), so findings never fail the build. Tables: `/tmp/audit-code/dep/bun-audit.json` and `/tmp/audit-code/vuln-table.txt`.

### 4.4 Dependencies never imported

- **Never referenced as a string in `src`, `supabase`, `scripts`, `tests` or the config files (ripgrep):**
  - `@hookform/resolvers`
  - `web-vitals` (`src/lib/webVitals.ts` does not import it)
  - `@types/file-saver` (also listed under dependencies rather than devDependencies)
  - `@xmldom/xmldom` (present only as an override pin; `mammoth` depends on it transitively)
  - `harfbuzzjs` (the WASM is served from `public/fonts`, so the package may only be the source of those copied files)
  - `ws`
  - devDependencies: `@lovable.dev/vite-plugin-dev-server-bridge`, `@lovable.dev/vite-plugin-hmr-gate`, `@tailwindcss/typography`, `drizzle-orm`, `postgres`, `happy-dom`
- **Referenced only by files that are themselves unreachable (knip):** `lodash`, `file-saver`, `react-hook-form`, `input-otp`, `vaul`, `embla-carousel-react`, `react-day-picker`, `react-resizable-panels`, and Radix `aspect-ratio`, `context-menu`, `hover-card`, `menubar`, `navigation-menu`, `toggle`, `toggle-group`.
- **False positives in knip's list:** the four `@fontsource/*` packages are used through `url()` in `src/styles/fonts.css`.
- **Used but not declared:** `pngjs` (3 tests and one script) and `playwright` (4 scripts).

### 4.5 Duplicate versions

- Single version in `bun.lock`: `react` 18.3.1, `react-dom` 18.3.1, `scheduler`, `pdfjs-dist` 4.10.38, `pdf-lib` 1.17.1, `jszip`, `fflate`, `dompurify`, `lodash`, `date-fns`, `@tanstack/query-core`.
- Two or more versions: 84 packages overall. Runtime-relevant ones are `pako` (1.0.11 and 2.1.0 via `fast-png`), `tslib` (1.14.1 under `pdf-lib`, 2.8.0, 2.8.1), `idb-keyval` (6.3.0 and 6.2.2), `use-sync-external-store` (1.6.0 and 1.5.0), `react-is` (16, 17, 18), `@modelcontextprotocol/core` (2.3.0 and 2.3.1).
- The PDF stack is five separate libraries: `pdf-lib`, `pdfjs-dist`, `jspdf`, `@pdfsmaller/pdf-encrypt` and `@pdfsmaller/pdf-decrypt`.

### 4.6 Licences

From `public/licences/third-party.json` (98 entries): MIT 77, Apache-2.0 10, OFL-1.1 4, BSD-2-Clause 2, BSD-3-Clause 1, ISC 1.

Not purely permissive:
- `libheif-js`: LGPL-3.0 (already known).
- `dompurify`: MPL-2.0 OR Apache-2.0. Apache can be chosen.
- `jszip`: MIT OR GPL-3.0-or-later. MIT can be chosen.

`public/licences/` ships the GPL-3.0 and LGPL-3.0 texts. I did not run an independent licence scan of all 1,051 transitive packages.

---

## 5. Build configuration

### 5.1 TypeScript strictness

| Setting | `tsconfig.app.json` (covers `src`) | `tsconfig.json` (root) | `tsconfig.node.json` (`vite.config.ts` only) |
|---|---|---|---|
| `strict` | **false** | not set | true |
| `strictNullChecks` | off (follows `strict`) | **false** | on |
| `noImplicitAny` | **false** | **false** | on |
| `noUnusedLocals` / `noUnusedParameters` | false / false | false / false | false / false |
| `noFallthroughCasesInSwitch` | false | not set | true |
| `skipLibCheck` | true | true | true |
| `allowJs` | not set | true | not set |

The root config has `"files": []` plus project references. `scripts/`, `tests/`, `supabase/` and `drizzle/` are in no tsconfig.

### 5.2 Vite (`vite.config.ts`)

- React SWC, the Lovable MCP plugin, the tagger in development, gzip and brotli compression outside development, and an optional visualiser (`ANALYZE=1`).
- `server.host: "::"`, port 8080, HMR overlay off.
- `optimizeDeps.force: true`, so dependencies are re-bundled on every dev start.
- `build.sourcemap: false`, `cssCodeSplit: true`, `chunkSizeWarningLimit: 1200` (raised from the default 500, which hides large-chunk warnings).
- No `manualChunks`.

### 5.3 Other configuration

- **Tailwind:** `darkMode: ["class"]`; content globs include `./pages`, `./components` and `./app`, which do not exist; the only plugin is `tailwindcss-animate`.
- **ESLint:** `no-explicit-any` and `no-unused-vars` are off. The design-token and layer-boundary rules are all at `warn`, so they cannot fail CI.
- **Vitest:** jsdom, globals, `src/**/*.{test,spec}.{ts,tsx}` only, `canvas` aliased to a stub. No coverage configuration.
- **Playwright:** Chromium only, serial, `npm run dev` as the web server.
- **Scripts:** `predev` and `prebuild` run `generate-sitemap.ts`, which rewrites files in `public/` on every dev start. `postbuild` runs `prerender-tools.ts`. `ci:content` calls `tsgo`, which is not a declared dependency and is not in `node_modules/.bin`.
- **Size budget (`.size-limit.cjs`):** 200 KB gzip for `index-*.js`, 60 KB for CSS.
- **Headers (`public/_headers`):** HSTS, COOP, CORP, COEP `credentialless` and a CSP. The CSP differs from the `<meta>` CSP in `index.html:35` (see R7).

### 5.4 `dist/`

`dist/` does not exist, and I did not run the build. The 25 largest chunks and the total JS size are therefore **not available**.

As a proxy, the static (eager) import closure of `src/main.tsx` is 474 files and 1.83 MB of source. Excluding the type-only `supabase/types.ts` (632 KB, erased at build), the largest contributors are:

| Source bytes | Module |
|---:|---|
| 530,076 | all 355 `tool.config.ts` files, via `src/tools/registry.ts` |
| 86,102 | `src/seo/registry/tools.ts` |
| 85,888 | `src/lib/toolCategories.ts` |
| 52,046 | `src/tools/registry.ts` |
| 46,113 | `src/App.tsx` |
| 45,382 | `src/lib/seoConfig.ts` |

### 5.5 Tests

| Area | Test files | `it(` / `test(` / `Deno.test(` |
|---|---:|---:|
| `src/tools` | 173 (116 `engine.test.ts`, 55 in `shared/`, 2 other) | 1,249 |
| `src/lib` | 12 | 53 |
| `src/test` | 4 | 20 |
| `src/pages` | 3 | 11 |
| `src/components` | 1 | 2 |
| `src/seo` | 1 | 1 |
| `src/hooks`, `contexts`, `exceptions`, `validation`, `workspace` | 0 | 0 |
| `supabase/functions` (Deno) | 25 | 96 |
| `tests/e2e` (Playwright) | 17 | 38 |
| `tests/load` | 3 k6 scripts | | |
| `sdks`, `scripts`, `extension*` | 0 (not counting Swift `Tests/`) | | |

- There are 4 `.skip`, `.only` or `.todo` occurrences.
- `ci.yml` runs lint, `tsgo --noEmit`, vitest, build and the size check. It does not run the Deno tests or Playwright.

### 5.6 Engines without `engine.test.ts`

**237 of 353** engines have no `engine.test.ts` in their folder; 116 do. Some of the 237 are covered indirectly by the 55 `src/tools/shared/*.test.ts` files, but I did not map which.

Without a test, by group (representative names; the full list is the output of `for d in src/tools/*/; do [ -f $d/engine.ts ] && [ ! -f $d/engine.test.ts ] && basename $d; done`):

- **PDF:** `add-arrows-pdf`, `add-shapes-pdf`, `annotate-pdf`, `batch-pdf-converter`, `bulk-pdf-compression`, `create-fillable-pdf`, `fill-pdf-forms`, `highlight-pdf`, `underline-pdf-text`, `strikethrough-pdf-text`, `pdf-markup-tool`, `remove-watermark-pdf`, `remove-background-pdf`, the PDF report tools (`pdf-page-counter`, `pdf-font-extractor`, `pdf-link-extractor`, `pdf-accessibility-checker` and similar), `pdf-to-jpg`, `pdf-to-png`, `pdf-to-word`, `pdf-to-excel`, `pdf-to-ppt`, `pdf-thumbnail-generator`.
- **Office:** all `word-*`, `excel-*`, `ppt-*`, `csv-to-excel`, `json-to-excel`, `html-to-pdf`, `email-to-pdf`.
- **Image:** nearly all `image-*`, the format converters (`jpg-to-png`, `heic-to-jpg` and similar), the compressors, `remove-background`, `photo-collage`, `svg-to-png`, `svg-to-jpg`.
- **Code and data:** `css-*`, `js-*`, `html-*`, `sql-*`, `xml-*`, `csv-*`, `json-formatter`, `regex-tester`, `graphql-formatter`, `env-*`.
- **Security and text:** `hmac-generator`, `xor-encrypt`, `caesar-cipher`, `salt-generator`, `secure-token-generator`, `random-*`, `password-strength-analyzer`, `jwt-expiry-checker`, `checksum-validator`, `file-integrity-checker`, most text analysers and unit converters.

---

## 6. Architectural risks

No P0 was found.

### P1

**R1. `package-lock.json` is stale and npm cannot use the manifest, yet one CI job and Playwright depend on npm.**
- Evidence: section 4.1; `npm audit --package-lock-only` → `EOVERRIDE`; `.github/workflows/db-checks.yml:38` (`npm ci`), `:41` (`npm run build`); `playwright.config.ts` (`npm run dev`).
- Impact: the tool smoke job after migrations cannot install. If it ever did, it would test react-router 6, pdfjs 3 and zod 3 instead of what ships. Security scanners that read `package-lock.json` report on the wrong tree.
- Recommendation: delete `package-lock.json` and `bun.lockb`, keep `bun.lock`, and switch `db-checks.yml` and the Playwright `webServer` to bun. If npm must stay, make each override spec equal the direct spec and regenerate the lock.

**R2. Type safety is effectively off, and the CI type check probably checks nothing.**
- Evidence: `tsconfig.app.json` has `strict: false` and `noImplicitAny: false`; the root has `strictNullChecks: false`. `ci.yml:27` and `content-ci.yml:22` run `bunx tsgo --noEmit` against a root config with `"files": []` and references only; without `-b` that selects no files. `tsgo` is not in `devDependencies`. There are 149 `as any`, 121 `: any`, 107 `as never` and 174 `as unknown as`.
- Impact: null and undefined bugs and wrong-shape backend payloads reach production unchecked across 181k lines. The green type-check step gives false assurance.
- Recommendation: change CI to a build-mode check (`-b --noEmit`) with a pinned, declared compiler. Turn on `strictNullChecks` first, per folder, starting with `src/tools`, which has only 6 `as any`.
- Caveat: I did not run the type check, so the "checks nothing" claim rests on how solution-style tsconfigs behave.

**R3. The first page load eagerly includes the whole tool catalogue.**
- Evidence: `src/App.tsx` statically imports `@/tools/registry`, which statically imports 355 configs (530 KB of source). Together with `seo/registry/tools.ts`, `toolCategories.ts` and `seoConfig.ts`, that is about 750 KB of catalogue source in the eager closure (section 5.4). `chunkSizeWarningLimit` is raised to 1200 and there is no `manualChunks`.
- Impact: every visitor, including one opening a single tool, downloads and parses FAQ, how-to and SEO text for all 355 tools. The 200 KB gzip budget in `.size-limit.cjs` is at risk.
- Recommendation: split the registry into a slim route table (slug, name, category, loader) for `src/App.tsx` and load the full config with each tool chunk; load the search index on first search.
- Caveat: the actual chunk size is unmeasured because `dist/` is absent.

### P2

**R4. About 210 files and 20k lines are dead, including modules `AGENTS.md` presents as current.**
- Evidence: section 3.9.
- Impact: contributors and AI agents follow `AGENTS.md` into code that never runs (`toolCancel`, `useToolRun`, `BatchRunner`, `ProcessingView`). The dead File Platform client is the only general upload path and could be wired to a tool page by mistake.
- Recommendation: delete or quarantine the unreachable files, add knip to CI, and correct the `AGENTS.md` lines on cancel flow, batch runner and the `src/pages` preload glob.

**R5. Telemetry consent is applied to one of several pipelines, and the consent banner is never shown.**
- Evidence: `src/lib/analytics.ts:5` checks `isTelemetryAllowed()` (opt-in, `src/hooks/useTelemetryConsent.ts:26-29`). `src/lib/analytics/track.ts` (page views with referrer and UTM), `src/lib/webVitals.ts`, `src/lib/monitoring`, `src/lib/errorReporter.ts` and `src/lib/logger.ts` have no such check. `src/components/TelemetryConsentBanner.tsx` is unreachable; consent can only be set from the Profile page.
- Impact: anonymous visitors are tracked by the unguarded pipelines without being asked, while the guarded funnel pipeline stays silent for almost everyone, so funnel dashboards are near-empty.
- Recommendation: one telemetry module, one consent gate, and mount the banner.

**R6. Three overlapping global error handlers ship raw error messages.**
- Evidence: `src/lib/errorReporter.ts:107-127`, `src/lib/logger.ts:85-103` and `src/lib/sentry.ts:15-25` each listen to `error` and `unhandledrejection`. They send `message.slice(0, 500)` and the stack unmodified (`src/lib/errorReporter.ts:80-81`, `src/lib/logger.ts:51-52`).
- Impact: each uncaught error produces up to three backend writes. An exception thrown outside `ToolShell`'s guarded logger (for example from a library, quoting a file name or a fragment of input) is stored server-side. That contradicts the care taken in `src/tools/shared/safeLog.ts`.
- Recommendation: keep one handler and apply the `safeError` reduction, or scrub messages, on tool routes.

**R7. The two CSPs disagree, and both allow inline and eval scripts.**
- Evidence: `index.html:35` allows `https://fonts.googleapis.com` and `https://fonts.gstatic.com`. `public/_headers` has `style-src 'self' 'unsafe-inline'` and `font-src 'self' data:` with neither host. Both have `script-src 'self' 'unsafe-inline' 'unsafe-eval' blob:`. `connect-src` has no Sentry host.
- Impact: where the header is applied, browsers enforce both policies, so the Font Pairing Visualizer's Google Fonts are blocked and Sentry posts would be blocked if a DSN were set. `'unsafe-inline'` and `'unsafe-eval'` remove most of the XSS protection a CSP gives.
- Recommendation: one CSP source; add the font hosts (or self-host those fonts); test dropping `'unsafe-eval'` to `'wasm-unsafe-eval'` and replacing inline scripts with hashes.
- Caveat: I did not confirm that the host applies `_headers`.

**R8. Unvalidated redirect targets.**
- Evidence: `src/pages/settings/TwoFactor.tsx:25/89/168` and `src/pages/marketplace/ListingDetail.tsx:101-107` (section 3.7).
- Impact: a phishing link through a trusted "Continue" button after two-factor; marketplace listings can open arbitrary schemes.
- Recommendation: reuse the `Login.tsx` check (`startsWith("/") && !startsWith("//")`) for `next`; allow only `https:` for `launch_url`.

**R9. `/admin/compliance` has no route guard.**
- Evidence: `src/App.tsx:614` renders `<AdminCompliance />` bare, while its neighbours use `<AdminRoute>`. The page queries `evidence_artifacts`, `dsr_requests` and `legal_holds` and calls `trust-api`.
- Impact: any visitor can load the admin UI. Data exposure then depends entirely on row-level policies and the function's own checks, which I could not inspect.
- Recommendation: wrap it in `AdminRoute` and confirm the policies on those three tables.

**R10. Build and test tooling carries critical and high advisories, and the dev server listens on all interfaces.**
- Evidence: section 4.3; `vite.config.ts` `server.host: "::"`; the CI audit step ends in `|| true`.
- Impact: developer machines and CI runners are exposed, not end users. Nothing prevents a vulnerable runtime package from landing later.
- Recommendation: upgrade `vite`, `vitest` and `rollup`; remove `ws`; make the audit fail on high or critical in runtime dependencies.

**R11. Two thirds of engines have no engine test.**
- Evidence: 237 of 353 (section 5.6). No tests exist for hooks, contexts, exceptions or validation. Deno and Playwright suites are not in `ci.yml`.
- Impact: regressions in the Office, image and security tools are caught only by the manual audit scripts.
- Recommendation: prioritise the security group (`hmac-generator`, `xor-encrypt`, `secure-token-generator`, `password-strength-analyzer`) and the Office converters; add `deno test` to CI.

**R12. Backend URL and public key are hard-coded, bypassing environment configuration.**
- Evidence: the project host is hard-coded in `src/lib/analytics/track.ts:2`, `src/lib/webVitals.ts:62`, `src/pages/admin/AdminAuditExport.tsx:61,119` and `index.html:47-48`. An anon-role key literal sits at `src/lib/analytics/track.ts:3` and is sent as a query-string parameter at `:57`.
- Impact: the key is the public anon key, so this is not a secret leak. A project move or key rotation will silently break analytics, web vitals and audit export, and the key appears in URL logs.
- Recommendation: use `import.meta.env.VITE_SUPABASE_URL` and the publishable key everywhere.

**R13. Edge functions import inconsistent library versions.**
- Evidence: `@supabase/supabase-js` is imported as `npm:@2` (98 times), `esm.sh@2.45.0` (37), `esm.sh@2` (13), `esm.sh@2.45.4` (4), `esm.sh@2.57.4` (1) and `npm:^2.119.2` (3). `zod` is imported as 3.23.8 (16), `@3` (2) and `^4.6.7` (2). `_shared` has duplicate helper pairs. 49 of the 60 function blocks in `supabase/config.toml` set `verify_jwt = false`.
- Impact: unpinned ranges change behaviour between deploys; zod 3 and 4 differ in API; every function with gateway verification off relies on its own check being right.
- Recommendation: one import map with pinned versions; merge the duplicate helpers.
- Scope note: of the functions with verification off, I sampled seven (`admin-directory`, `finops-rollup`, `web-vitals-rollup`, `analytics-rollup`, `category-analytics-rollup`, `file-lifecycle-tick`, `invitation-accept`). All call a shared caller, admin or cron check. I did not review the other 42.

### P3

- **R14.** A 669-line `src/App.tsx` with 251 hand-written routes and 221 lazy declarations; the route manifest is unused. Move to a data-driven table grouped by area.
- **R15.** ESLint boundary and design-token rules are warnings only; `no-explicit-any` and `no-unused-vars` are off.
- **R16.** Unused and undeclared dependencies (section 4.4); 35 packages a major behind (section 4.2); `optimizeDeps.force: true` slows every dev start; `jsdom` 20 is eleven majors behind.
- **R17.** `predev` rewrites sitemap files in `public/` on every dev start, creating noise in the working tree.
- **R18.** Stray binaries in the source tree and repo: `src/tools/shell/*.png`, the tracked `bun.lockb`, extension zips in `public/`.
- **R19.** JSON-LD is injected with `JSON.stringify` without escaping `<` (`src/components/navigation/AutoBreadcrumbs.tsx:148`). Safe with current static data; unsafe if titles ever come from the CMS.
- **R20.** Many admin pages exceed 400 lines and mix data access with UI (`AuthzPage` 797, `CategoriesAdmin` 736).
- **R21.** Nine circular imports (section 3.10); only `seo/registry/tools.ts` ↔ `seo/urls.ts` is a static cycle.

### Informational

- **I1.** The local-processing claim holds for the 355 tool pages (section 2.2). The three tools with declared exceptions state them in their config.
- **I2.** The workspace and the landing-page canvas keep dropped files in IndexedDB on the device until closed (`src/workspace/canvasStore.ts:88`). Worth a line in the privacy copy.
- **I3.** Licences: `libheif-js` is LGPL-3.0; `dompurify` and `jszip` are dual-licensed with a permissive option.
- **I4.** The Supabase session is in localStorage (library default), so any XSS would expose it. This raises the value of fixing R7.
- **I5.** `main.tsx` unregisters all service workers and clears caches on every load, while `PWAInstallPrompt` and `manifest.json` still offer installation. An installed app has no offline support.

---

## 7. Uncommitted change in `supabase/functions/mcp/index.ts`

```
 supabase/functions/mcp/index.ts | 16 ++++++++--------
 1 file changed, 8 insertions(+), 8 deletions(-)
```

The file is generated ("Bundled from src/lib/mcp/index.ts by @lovable.dev/mcp-js"). Only import specifiers changed:

- `npm:@lovable.dev/mcp-js@3.7.2` → `@3.6.0` (5 lines, including the `/stacks/supabase` entry).
- `npm:@supabase/supabase-js@2.120.1` (exact) → `@^2.119.2` (range) (3 lines).

Tool definitions, auth and handler code are unchanged. The working copy now matches the installed versions (`mcp-js` 3.6.0, `supabase-js` ^2.119.2), so it looks like a local regeneration by the Vite MCP plugin. Compared with the committed file it is a downgrade of `mcp-js` and a loosening of the `supabase-js` pin. The better fix is to upgrade `@lovable.dev/mcp-js` to 3.7.2 in `package.json` and regenerate, rather than commit this as is. I left the change in place.

---

## Not verified

- Bundle and chunk sizes: `dist/` is absent and the build was not run.
- The type check, lint, the unit test suite and e2e were not run.
- Database row-level policies, grants and whether the `error_reports` insert from `logger.ts` is permitted: no database access was used.
- Whether the hosting layer applies `public/_headers`.
- Whether react-router's `Link` blocks `javascript:` targets (R8).
- Auth checks in 42 of the 49 edge functions with gateway JWT verification off.
- A full transitive licence scan, and the contents of `bun.lockb` (binary).
- Whether each `createObjectURL` is revoked on every code path; only per-file counts were compared.
