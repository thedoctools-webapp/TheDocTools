# Phase 3 | Foundation assessment and first safe tranche

Date: 23 December 2026. Overall: Partially Verified, not complete.

## Completed

- Read the uploaded Phase 3 instructions and current Phase 1/2 references.
- Read-only live inspection: 385 public tables, all with RLS; 658 policies; 414 functions; 277 triggers; database 660,376,723 bytes.
- Exact catalogue counts: 355 published and 27 archived, zero premium flags.
- Confirmed nine private buckets, no stored objects and 23 active schedules.
- Reuse design, schema relationships, permission matrix, indexing/retention strategy, migration and rollback gates documented in `docs/architecture/phase3-backend-foundation.md`.
- Added validated interface persistence and consent-withdrawal checks in central and both inspected legacy analytics transports.
- Tested both guest beacon and authenticated fetch paths; queued events are discarded on withdrawal and not replayed on later consent. Legacy asynchronous session lookup rechecks consent.
- Browser checks in light/dark: validated corrupted preference values, preserved valid compact density, guest JSON processing and exact long-integer download with Cloud requests blocked, and guest administrator navigation redirected to sign-in.

## Checks

| Check | Status | Evidence |
| --- | --- | --- |
| Code check | Passed | Latest platform entry after local edits: build OK |
| Initial full tests | Passed | 1,698 tests, before legacy-consent cases |
| Final regression | Passed | 1,702 tests across 197 files; includes all seven new consent cases and eight preference cases |
| Browser | Passed | `/tmp/browser/phase3-foundation/check.py`, both themes |
| Lint on changed code | Partially Verified | No errors; analytics hook-import boundary warnings remain |
| Quick security scan | Requires review | One screenshot-storage error, one public-author informational note |
| Fresh deep scan | Pending | Started before code changes; results cover that saved baseline, not this tranche |
| Migration/rollback | Not Tested | No migration; backup inventory and isolated testing not confirmed |
| Real accounts / email / MFA | Not Tested | No credential/account mutation |
| All 355 outputs / production | Not Tested | This turn tested one real tool output; not published |

## Important findings

- Screenshot policy binds storage object name to a published tool screenshot, or permits an administrator. The quick scanner flags non-owner access, not an unconditional all-object predicate. It remains open pending direct allow/refuse tests with objects.
- Direct column-privilege checks confirm public author names are readable but the internal user_id is not, for both anon and authenticated. No finding was dismissed.
- `has_permission` requires staff aal2. `has_role` checks suspension but not aal2; several underlying data policies use it. Applying a blanket MFA change would affect the administrator without a verified factor and requires an owner decision.
- Existing admin analytics sum capped responses and therefore cannot be treated as full metrics.
- Existing account password change lacks current-password input. Recovery page lacks explicit recovery state validation. These remain in the implementation queue while profile/authentication scope is pending.
- Existing account export has capped/error-ignored reads. Cross-device interface preferences are not implemented.
- Only one old central event exists. A registry and handler are not evidence that all tool lifecycle events are instrumented.
- Current task-history size/count access is refused. Historical Phase 1 numbers were not relabeled as fresh measurements.
- Stale-content schedule remains active for Monday 28 December 09:00 UTC; no successful run was asserted.

## Waiting on the owner or unavailable evidence

1. Profile-data scope.
2. Newest UTC backup timestamp from More -> Database -> Manage -> Backups.
3. MFA policy for the administrator not yet enrolled.
4. Isolated safe migration/policy/rollback environment.
5. Deep-scan completion, real sign-in/email flows and direct permitted/refused account checks.

No database rows were deleted, no schema or storage policy changed, no account privileges changed, no schedules changed, and nothing was deployed or published.
