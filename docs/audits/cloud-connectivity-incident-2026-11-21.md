# Public Data API Connectivity Report

**Date:** 2026-11-21

**Scope:** Investigate the uploaded production connection logs and verify public reads from the published app.

**Status:** The public data API remains unavailable after one backend restart. No application code or database schema was changed.

## Executive summary

The published site and its public pages render, but browser requests to the public data API fail. The uploaded logs contain 64 `Failed to fetch` events over two short periods on 2026-11-20, covering SEO metadata, tool catalog, documentation, public settings, plans, localization, feature flags, and client error reporting.

The application URL configuration matches the connected Lovable Cloud project. A CORS preflight from the published site returned an allow response, so the evidence does not indicate a CORS configuration problem. The first database read check reported that the connection pooler was unavailable. One backend restart restored SQL reads, but the public REST API continued returning HTTP 521 or timing out, and browser requests continued failing. The exact underlying infrastructure fault cannot be identified from client-side evidence alone.

## Findings and severity

| Severity | Finding | Evidence |
| --- | --- | --- |
| High | Public REST data requests are unavailable from the published app. | Browser requests to public REST endpoints failed with `net::ERR_FAILED`; direct public reads returned HTTP 521 after the restart. |
| High | Database access was intermittently unavailable before recovery. | The initial read-only database query reported an unavailable connection pooler. A later `select now()` succeeded after restart. |
| Medium | The original `Failed to fetch` logs do not identify an HTTP status or a specific root cause. | The uploaded JSON contains the generic browser message for all 64 entries. |
| Low | Preview-only checks do not exercise CMS SEO overrides. | The SEO override intentionally skips local and preview hosts, so the published-site test was used. |

### Confirmed immediate cause

The public data API request path is failing independently of the normal public-page rendering. CORS preflight is allowed, the client configuration matches the connected backend, and database SQL reads recovered after restart. However, the public REST endpoint still returned HTTP 521 and the published browser reported network failures.

### Not confirmed

The available tools do not expose the internal logs for the public REST gateway or its upstream service. Therefore, the specific infrastructure component behind HTTP 521 is unverified. The generic uploaded `Failed to fetch` entries alone are not proof of CORS failure.

## User impact

- Public routes continue to render, including the home, pricing, documentation, and JSON Formatter pages.
- Data-backed sections may be empty or use their local fallback while public reads fail. SEO overrides, localized strings, and CMS-backed catalog data may not load.
- Client-side tools remain available; this incident does not send user file contents to the backend.
- No records were modified or lost by this investigation.

## Changes made

- No source-code changes.
- No database schema, row, or policy changes.
- No secrets or client credentials were changed.
- One Lovable Cloud backend restart was requested. It restored SQL read access but did not restore the public REST API.

No frontend workaround was added because it would hide or duplicate the symptom without repairing the unavailable service. The existing telemetry circuit breaker already stops repeated reporting attempts after consecutive failures.

## Verification performed

1. Parsed both uploaded JSON logs: 14 and 50 failures, all reported as `Failed to fetch`, between 2026-11-20 12:57:06 and 13:05:28 UTC.
2. Confirmed the configured backend URL and publishable key match the connected Lovable Cloud project, without changing either value.
3. Sent a CORS preflight from the published site origin; it returned HTTP 200 with an allow-origin response and the requested headers.
4. Checked the public app after restart: the home page returned HTTP 200, while its public data requests failed.
5. Checked the public REST read after restart: it returned HTTP 521, including for a zero-row query, and a later retry timed out after ten seconds.
6. Checked database health through Lovable Cloud: status reported healthy and the read-only `select now()` query succeeded after restart.

## Required next action

The public data API needs a Lovable Cloud infrastructure investigation and restoration because it still returns HTTP 521 after a backend restart.

After restoration, repeat read-only public checks for `seo_metadata`, `tools`, `plans`, and `site_settings`, then verify the same requests in a fresh published browser session. Do not alter RLS, disable security, replace the backend, or change the configured client URL to work around this incident.

## Production readiness status

- Public page rendering: verified.
- CORS preflight: verified as allowed.
- Client backend configuration: verified as matching the connected project.
- Database SQL read after restart: verified.
- Public REST reads: **not verified; currently failing**.
- Backend gateway logs and exact infrastructure root cause: unavailable to this investigation.
- Full authentication, admin, and whole-application production audit: outside this connectivity check and still open on the roadmap.