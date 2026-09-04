# Backend recovery, simplification and cleanup

## What is actually wrong right now

Every "Failed to fetch" in your log is the same single root cause: the backend's data API is currently **not answering at all**. From the sandbox:

- Data API (tables, RPCs): returns an infrastructure-level failure, not an app error
- Direct database connection: connection pooler times out
- Auth service: responds fine

So this is not a bug in `report_client_error`, `i18n_locales`, `tenants`, `seo_metadata` or `tools`. Those requests fail because the database layer behind them is overloaded/stuck. The reason it got there is the second half of the problem: the backend has grown to **110 edge functions** and a very large schema (20+ subsystem prefixes: `notif_`, `mon_`, `sec_`, `pay_`, `crm_`, `mkt_`, `cs_`, `wh_`, `ai_*`, `i18n_*`, analytics, web vitals, finops, SLO...), with several cron pumps firing every few minutes against it. Boot of a single page currently fans out to many separate queries, and the error reporter retries on failure, which amplifies load exactly when the DB is struggling.

## Plan

### Step 1 | Get the backend back up (blocking, needs your approval)
Restart the Lovable Cloud backend instance, then poll until healthy and re-verify the data API and pooler from the sandbox. Nothing else can be validated until this is green.

### Step 2 | Stop the self-amplifying failure loop (frontend resilience)
So a backend hiccup never again produces this error storm:
- `report_client_error` becomes fire-and-forget with a hard circuit breaker: after 2 consecutive transport failures it stops for the rest of the session (today it retries forever and each retry logs another error).
- Boot-path reads (`i18n_*`, `tenants`, `tenant_domains`, `seo_metadata`, `tools` schema probe) get: a single shared boot query, short timeout, cached fallback, and no error reporting on transport failure.
- App renders fully with defaults when the backend is unreachable, instead of degrading into a retry loop.

### Step 3 | Cut background load
Audit every scheduled job (cron pumps, rollups, digests, guards, maintenance ticks) and:
- Disable jobs for subsystems that have no UI traffic yet
- Move 1-5 minute pumps to sensible intervals (15 min / hourly / daily)
- Keep only: outbox pump, notification worker, rollout guard, one nightly rollup

### Step 4 | Backend inventory and decision list
Produce one written inventory of all 110 edge functions and all table groups, each marked **keep / merge / retire**, based on whether app code actually calls it. You review that list before anything is deleted. Nothing is dropped without your sign-off.

### Step 5 | Consolidate to a simple backend
Execute the approved list:
- Merge near-duplicate functions (multiple notification dispatchers, multiple analytics ingests, overlapping OAuth helpers) into one per concern
- Delete dead functions and their `config.toml` entries
- Drop unused tables in a reviewed migration (data export first for anything non-empty)
- Target: roughly 25-35 edge functions, a schema of clearly-owned subsystems, and a documented map of what each one is for

### Step 6 | One admin dashboard instead of 76 pages
Replace the sprawl of admin pages with a single console shell plus a small number of real sections: Overview, Users & roles, Content, Tools, Observability (errors + health + web vitals in one place), Notifications, Security & audit, Settings & flags. Retired pages redirect to their new home so no bookmark 404s.

### Step 7 | Repo cleanup
Remove unused files/folders: stale scripts, generated reports, unreferenced SDK stubs and browser-extension folders that aren't shipped, dead docs. Verified by typecheck plus the existing smoke and E2E tests.

### Step 8 | Verify
Typecheck, unit tests, Playwright smoke over tool pages, and a clean browser boot with zero failed requests in the console.

## Technical notes
- Recovery order matters: restart first, then reduce cron pressure, then delete anything. Deleting tables while the DB is unhealthy risks a failed migration mid-flight.
- All table drops go through reviewed migrations with row counts shown; non-empty tables get a CSV export first.
- Redirect map for retired admin routes lives in the router so old links keep working.
- Circuit breaker for error reporting is a small module in `src/lib/monitoring/` so every caller inherits it.

## Scope check
Steps 4-7 are destructive by nature. I will bring you the keep/merge/retire list and wait for approval before removing any function, table, page, or folder.
