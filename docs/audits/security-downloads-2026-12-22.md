# Security scan repairs: downloads and screenshots

Date: 2026-12-22

## Scope and status

Reviewed all 24 warnings from the saved deep scan and the single informational database note. No critical finding was present. The scan data was dated 2026-12-20; no new deep scan was requested or run.

Four findings were repaired and marked fixed:

| Finding | Correction | Verification |
| --- | --- | --- |
| Removed tool screenshots remained viewable | Screenshot references are signed for 60 seconds and refreshed while visible. A storage access rule permits signing only for the exact object referenced by a published tool, or by an administrator. | The applied database rule was read back and confirms the exact `storage.objects.name` match. There are currently zero tools with screenshot references. Real-image verification was not possible. |
| Shared files remained downloadable after revocation | The share-download handler rechecks token, expiry, revocation, password, scan state and download allowance, then streams the file directly. It no longer returns a reusable storage URL. | Unit tests and a live unsigned/invalid-token request passed. A real shared-file download was not exercised. |
| Private files remained downloadable after access removal | The private-download handler rechecks the current asset grant and streams bytes directly. Saved storage links are never exposed to the browser. | Unit tests passed and the deployed unsigned request returned 401. A real signed-in download was not exercised. |
| A copied signed link briefly bypassed revoked access | Browser-facing private and shared download responses no longer contain storage links. Authorization happens again for every download. | Focused regression tests and deployed visitor checks passed. |

## Same-rule sweep

The same reusable-link pattern was removed from three related private-file flows even though they were not separate scan findings:

- Execution results: `execution-artifact` now returns the artifact bytes after owner verification.
- Privacy exports: `trust-api` now returns export bytes after requester verification.
- Compliance evidence: `compliance-bundle` now returns the JSON bundle after administrator and two-step verification.

`src/lib/files/download.ts` provides one browser path that converts an authorized response to a temporary local object URL and saves it. No storage credential or signed storage URL is returned.

The virus scanner's internal server-to-server signed URL remains. It is not returned to a browser and is needed for the configured scanner handoff.

## Implementation summary

- Added `supabase/functions/_shared/private-download.ts` to stream an internally signed object with safe download headers, no caching and content-type protection.
- Updated `file-download`, `file-share-download`, `execution-artifact`, `trust-api` and `compliance-bundle` to return bytes after authorization.
- Updated the private file browser, public share page, privacy export hook and compliance screen to save the streamed response.
- Added `src/hooks/useToolScreenshotUrl.ts` for 60-second screenshot signing and 45-second refresh while the image is visible.
- Added two migrations: the current-published-tool screenshot access rule, then a correction binding it explicitly to the storage object path.
- Existing public `/share/:token` and `/s/:code` routes are unchanged.

## Verification results

| Check | Result |
| --- | --- |
| Full application suite | Passed: 194 files, 1,677 tests |
| Focused private/shared download tests | Passed: 13 tests |
| Shared private-download server tests | Passed: 3 tests, including header-injection refusal and failed storage reads |
| Server type checks | Passed for all five changed handlers |
| Application build/typecheck log | Latest entries: build OK |
| Live `file-download` unsigned request | 401 |
| Live `execution-artifact` unsigned request | 401 |
| Live `trust-api` export unsigned request | 401 |
| Live `compliance-bundle` unsigned request | 401 |
| Live shared-file invalid token | 404, with no file data |
| Screenshot storage policy | Verified in the database: exact current object path plus published tool, or admin |
| Browser interaction check | Not run: the sandbox browser executable was missing; no browser was installed |
| Real signed-in private/shared downloads | Not tested: no suitable test file/account flow was used |
| Real screenshot signing | Not tested: no tool currently has a screenshot |

The function test runner reported "No test modules found" for the five handlers. This is not a passing handler test result; the actual checks are the shared Deno tests, type checks, application tests and live visitor requests listed above.

## Remaining findings

Twenty deep-scan warnings remain active after the four repairs. The separate public-author information note also remains.

- Administrator capabilities: chosen webhook events, public-URL test requests, AI instructions and administrative email.
- Workspace administration: invitations and free-plan seat management.
- AI conversation roles and agent fetching of public websites.
- OAuth device authorization for another registered application.
- Public telemetry: monitoring submissions, volume counters, session reads and visitor record updates.
- Newsletter confirmation tokens.

These were not ignored or marked fixed. Most describe intentional capabilities whose existing authorization, SSRF, rate-limit, allowlist or audit controls remain in place. The newsletter item still needs real email delivery before the temporary confirmation-token response can be removed safely; no email sender secret is configured.

## Deployment and data impact

The five changed server handlers were deployed successfully. No application publish was performed, so browser page changes await the next approved publish.

No user records, files, screenshots, task history, schedules or automation settings were deleted or changed. The only database changes were the two storage access-rule migrations.
