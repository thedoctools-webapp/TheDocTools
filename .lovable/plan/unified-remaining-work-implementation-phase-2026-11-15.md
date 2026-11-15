# Unified remaining-work implementation phase

## Goal

Consolidate the currently open product, architecture, safety, accessibility, and production-readiness work into one managed implementation phase. Preserve the existing DocTools design and client-side file privacy. Use the shared tool architecture, truthful capability descriptions, and output-based verification. Work in small ordered batches under this phase; do not claim completion from a successful render alone.

## Audited baseline

- Catalog and tool registry counts do not agree across generated status reports and the current registry; recalculate them from source before using counts.
- Five Phase 1 PDF entries remain on legacy pages: PDF to PDF/A, Edit PDF, Replace Text in PDF, Remove Watermark, and Remove Background from PDF. Current implementations contain limitations or misleading effects that require output-level review.
- The existing rebuild plan lists Phases 2-10 as incomplete, including core PDF, image, Office, developer/security, data, text, calculator/converter, design, and SEO tools. The root roadmap also has incomplete catalog migration and device-polish items.
- Additional open readiness items include admin 2FA-gated tests, a post-publish performance run, security email notices, passkeys, and a reviewed backend cleanup. Payment-provider integration remains explicitly out of scope.
- Existing typecheck, engine tests, catalog checks, content checks, output audits, and Playwright-based checks are the acceptance tools. The Playwright Test runner currently cannot launch its configured Chromium binary; use the available browser path or report this specific environment limitation rather than silently skipping browser checks.

## Workstreams (one phase, executed in this order)

### 1. Establish a trustworthy inventory and regression baseline
- Reconcile catalog, routes, SEO metadata, registry, sitemap, status report, roadmap, and output-audit counts from current source.
- Build a deduplicated list of unregistered live tools and already-completed work; remove stale contradictory checklist entries only when source evidence proves completion.
- Run typecheck, focused unit tests, available catalog/content/accessibility audits, and representative output/browser checks before changing tools. Record concrete failures and preserve current behavior outside the requested work.

### 2. Close the high-risk PDF gaps
- Migrate the five remaining Phase 1 PDF tools to `src/tools/<slug>/` with the shared ToolShell, lazy engine, validation, cancellation, and Node tests.
- Replace text only when the exported output actually reflects the requested replacement and does not expose the replaced source text; otherwise provide a clearly scoped, honest alternative instead of claiming secure replacement.
- Keep PDF/A explicitly described as preparation, not certified ISO conformance, unless a real validator proves the output.
- Make Edit PDF placement use viewer coordinates, crop boxes, and page rotation; validate page bounds and saved output.
- Audit watermark/background removal against rendered pixels. Do not claim either effect when the algorithm cannot demonstrate it. Prefer a clearly disclosed user-controlled, flattened operation over a false automatic-removal claim.
- Add tests for concrete behaviors and refusal/limitation rules. Retain signed-file and password-protection safeguards.

### 3. Complete the shared tool rollout and remaining tool phases
- Continue migration from legacy pages into the registry in category-sized batches, prioritizing security-sensitive, high-traffic, and currently misleading tools.
- Cover the rebuild plan's remaining PDF, image, Office, developer/security, data, text, calculator/converter, design, and SEO tool families using shared engines where transformations genuinely match.
- For each migrated tool, retain its public URL and existing useful options; add per-tool validation and engine tests that inspect saved output. Do not create placeholder engines or claim all catalog tools are verified until each has evidence.
- Preserve input signatures, file-size limits, cancellation, batch behavior, local-only processing, and legacy redirects. Update route, menu, search, SEO, sitemap, and QA sources from the registry without duplicate routes.

### 4. Finish accessibility, responsive, and discovery improvements
- Run the existing accessibility checker and audit for unlabeled icon-only controls, missing status announcements, keyboard gaps, and mobile overflow.
- Fix verified issues with existing semantic tokens and shared components; retain reduced-motion support and stable control sizing.
- Recheck representative desktop, tablet, and phone flows, including tool options, errors, progress, and downloaded results.

### 5. Production readiness and documentation
- Complete source-verifiable SEO, generated sitemap, route, type, unit, and output checks; run a public-site performance check only against the existing published site and report measured results.
- Review the AI streaming safety and dependency/SBOM opportunities only where the current code and workflow support a safe, testable implementation.
- Reconcile `roadmap.md`, `docs/REBUILD_PLAN.md`, `docs/TOOL_STATUS.md`, and relevant audit docs with verified facts. Keep blocked work named and specific; do not mark it complete based on assumptions.

## Guardrails and external blockers

- All document/image processing stays in the browser; never send user file bytes to a service or persist them in storage/database.
- Do not connect a payment provider; this remains explicitly skipped until the user chooses one.
- Do not enroll or use the administrator's MFA on the user's behalf. Admin-only tests remain open until an authorized signed-in MFA session is available.
- Security email alerts require an approved email delivery configuration; do not invent credentials or send messages without it.
- Database cleanup is destructive. First reconcile exact objects and references; export any nonempty data and obtain the required approval before destructive migrations or deploy actions.
- Do not add server-side fetching of arbitrary user URLs; maintain CORS/SSRF and privacy protections.

## Acceptance criteria

- Source-derived inventory counts agree across registry, routes, catalog, sitemap, status report, and QA data.
- Every completed tool batch passes typecheck and its engine tests; exported outputs are reopened/inspected for the user-visible effect and safety claims.
- High-risk PDF edits pass output-level tests for changed content, preserved unrelated content, coordinate correctness, and disclosure/refusal rules.
- Accessibility and responsive checks pass for the changed flows; no new console/runtime errors or duplicate routes are introduced.
- Full output, content, and available E2E/browser checks are run where the environment supports them; any unavailable test is named with its exact blocker.
- Roadmap and rebuild status describe only verified completion. Nothing is reported as production-ready without these checks.
