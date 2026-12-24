# Phase 3 | Administrator two-factor verification

Date: 23 December 2026

## Owner decision and backup evidence

The owner selected **Require it for all administrators**. Every privileged browser session must therefore be AAL2 before it can use administrative data access. This includes the second administrator account, asifvy1@gmail.com, which currently has no verified authenticator enrolled. It must enroll before regaining administrator access.

The owner supplied **22 December 2026 at 21:33:41 UTC** as the newest backup timestamp shown in More → Database → Manage → Backups. This is owner-supplied evidence; the backup contents were not independently restored or inspected in this session.

## Scope

- Keep every existing table, profile field, account, role grant, scheduled task and record.
- Require AAL2 for privileged application roles while leaving ordinary user and subscriber roles available at AAL1.
- Require AAL2 for platform, organization and workspace administrator checks, support-agent access, and the administrative organization-permission policy.
- Add the same requirement to the five workspace administrator policies that queried membership directly instead of using the shared helper.
- Preserve service-role and managed scheduler behavior. The existing session helper treats a request without browser JWT claims as service-side execution.
- Update server-side administrator overrides that use a service client and therefore cannot inherit the caller's AAL from the database helper.
- Do not publish the application. No scheduled task, retention rule or historical record is changed.

## Migration safety and rollback

The migration replaces function bodies without changing their names or arguments, so existing policies and callers retain their dependencies. It recreates only the affected policies. No table or column is dropped, no data is deleted, and no schema grant is broadened.

The migration includes transaction-local simulations for AAL1, AAL2 and service-role calls. Any failed assertion rolls back the whole migration. Rollback, if separately approved, would restore the previous function bodies and policy expressions; doing so would weaken access control and is not part of this change.

## Verification

- `0051_require_aal2_for_all_administrative_access` applied successfully to Lovable Cloud. Its transaction-local assertions passed for AAL1 refusal, AAL2 access, ordinary user continuity, workspace administration and service-role continuity.
- `0052_record_admin_aal2_access_verification` applied successfully. The persisted `phase3-all-administrators-aal2-2026-12-23` audit run records **6 passed and 0 failed**. The stored results were read back after migration.
- Focused shared server authorization tests: **20 passed and 0 failed**, including AAL1 administrator refusal, AAL2 administrator access and missing-token refusal.
- Full application regression suite: **1,702 passed and 0 failed** across 197 test files.
- Type checks passed for eight changed entrypoints: tool lifecycle, AI knowledge ingestion, AI agent resume, file virus scan, signing-key rotation, security center, webhook platform and execution run.
- The full REST API typecheck still reaches an existing type error in `_shared/rest-v1/routes-tools.ts`. The prompt-evaluation typecheck still reaches an existing AI provider-settings type error in `_shared/ai-gateway.ts`. Those unrelated files were not changed.
- The matching server fixes cover ten entrypoints: those eight plus REST API and prompt evaluation. The owner approved deploying only these fixes; all ten were deployed on 23 December 2026 and each answered HTTP 200 to a live start-up request afterwards. No other function was deployed and the website was not published.

## Deep security scan

The scan requested before this change completed with **31 warnings and no critical code finding**. A separate database scan included one screenshot-storage error and one informational public-author rule. The scan snapshot predates these MFA edits, so no finding was marked fixed from this work. Newly listed areas include completed developer-application reviews, revoked API keys, suspended-user profile writes, former organization members, invitations and AI instructions. They remain separate remediation scope.

## Not independently verified

- A real sign-in as either administrator.
- Authenticator enrollment by asifvy1@gmail.com.
- Live signed-in requests against the ten deployed server routes (only unsigned start-up requests were made).
- A production deployment or published-site check.
- Backup restoration.
