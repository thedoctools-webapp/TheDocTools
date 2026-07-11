# Volume 4 | Privilege Escalation Test Plan

For every role, one forbidden action + the blocking test.

| Role | Forbidden Action | Blocking Test | Guard Location |
|---|---|---|---|
| user | Publish a tool | `authz/user-cannot-publish-tool.spec.ts` | `ToolService.publish` -> `requireCan(actor,'publish','tool')` |
| user | Read another user's api_key | `authz/user-cannot-read-others-apikey.spec.ts` | `ApiKeyRepo.get` + RLS on `api_keys` |
| user | Escalate own global_role | `authz/user-cannot-set-role.spec.ts` | `UserService.updateRole` admin-only + trigger on `user_roles` blocks self-insert |
| viewer (org) | Edit an org page | `authz/viewer-cannot-edit-page.spec.ts` | `PageService.update` -> role check inside org |
| viewer (org) | Invite new member | `authz/viewer-cannot-invite.spec.ts` | `OrgService.invite` requires owner |
| editor (org) | Delete a tool | `authz/editor-cannot-delete-tool.spec.ts` | `ToolService.delete` admin/owner only |
| editor (org) | Change billing plan | `authz/editor-cannot-change-plan.spec.ts` | `BillingService.updateSubscription` owner only |
| owner (org A) | Read org B tools/pages | `authz/owner-cannot-cross-org.spec.ts` | `withTenant(orgId)` in every repo query + RLS |
| owner (org) | Change global feature flag | `authz/owner-cannot-toggle-flag.spec.ts` | `FeatureFlagService` admin-only |
| moderator | Delete a tool | `authz/moderator-cannot-delete-tool.spec.ts` | `ToolService.delete` admin only |
| moderator | Issue refund / change plan | `authz/moderator-cannot-billing.spec.ts` | `BillingService.*` admin/owner only |
| admin | Bypass moderation on AI content | `authz/admin-cannot-skip-moderation.spec.ts` | `AiPublishService` requires moderation pass regardless of role |
| any | Reuse a rotated refresh token | `auth/refresh-token-reuse.spec.ts` | `RefreshTokenService.rotate` invalidates prior chain, detects reuse |
| any | Bypass idempotency with replayed webhook | `webhooks/replay-blocked.spec.ts` | `idempotency_keys` unique constraint |
| unauthenticated | Read draft page | `authz/anon-cannot-read-draft.spec.ts` | RLS + `PageService.get` status filter |

## Negative-Path Discipline

- Every service method has a "denied" test in addition to the "allowed" test.
- CI fails if a new mutating endpoint ships without both.
- Coverage report groups tests by `resource x action` to detect gaps against `01-permission-matrix.md`.
