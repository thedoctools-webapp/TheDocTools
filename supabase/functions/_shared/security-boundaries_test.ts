import { assert, assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import {
  canDecideApprovalIndependently,
  canDecideOwnRunApproval,
  canInitializeProvisionedProfile,
  canUseTrackingSession,
  endsWithUserMessage,
  hasVerifiedAdminSession,
  isUnsafeObjectKey,
  isUuid,
  orgMembershipChangeProblem,
  pendingInviteProblem,
  tokenAssuranceLevel,
  trustedScopeId,
  trustedUserId,
  uploadedObjectProblem,
  isExecutionArtifactKeyOwnedByUser,
  isOwnedByUser,
  isSameTrackingUser,
  outOfScopeIds,
} from "./security-boundaries.ts";
import { MARKETPLACE_PAYOUTS_ENABLED } from "./marketplace-payouts.ts";

Deno.test("SCIM group member IDs stay inside the provisioning organization", () => {
  assertEquals(outOfScopeIds(["member-a", "member-b"], ["member-a"]), ["member-b"]);
});

Deno.test("existing global profiles are not rewritten by another organization's provisioning", () => {
  assert(!canInitializeProvisionedProfile(false));
  assert(canInitializeProvisionedProfile(true));
});

Deno.test("file folders can only be assigned by their owner", () => {
  assert(isOwnedByUser("user-a", "user-a"));
  assert(!isOwnedByUser("user-b", "user-a"));
});

Deno.test("execution artifact keys are scoped to both user and execution", () => {
  assert(isExecutionArtifactKeyOwnedByUser("user-a/run-a/result.pdf", "user-a", "run-a"));
  assert(!isExecutionArtifactKeyOwnedByUser("user-b/run-a/private.pdf", "user-a", "run-a"));
  assert(!isExecutionArtifactKeyOwnedByUser("user-a/run-b/private.pdf", "user-a", "run-a"));
  assert(!isExecutionArtifactKeyOwnedByUser("user-a/run-a/../private.pdf", "user-a", "run-a"));
});

Deno.test("tracking events cannot mutate another account's session", () => {
  assert(isSameTrackingUser("user-a", "user-a"));
  assert(!isSameTrackingUser("user-b", "user-a"));
  assert(!isSameTrackingUser("user-a", null));
});

Deno.test("approval decisions require a different person from the requester", () => {
  assert(!canDecideApprovalIndependently("user-a", "user-a"));
  assert(canDecideApprovalIndependently("user-a", "admin-b"));
});

Deno.test("marketplace payout generation stays disabled without verified purchases", () => {
  assertEquals(MARKETPLACE_PAYOUTS_ENABLED, false);
});
function tokenWith(payload: Record<string, unknown>): string {
  const enc = (v: unknown) => btoa(JSON.stringify(v)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  return `Bearer ${enc({ alg: "HS256" })}.${enc(payload)}.sig`;
}

Deno.test("admin powers in a handler need a two-factor session", () => {
  assertEquals(tokenAssuranceLevel(tokenWith({ aal: "aal2" })), "aal2");
  assertEquals(tokenAssuranceLevel(tokenWith({ aal: "aal1" })), "aal1");
  assertEquals(tokenAssuranceLevel(tokenWith({})), null);
  assertEquals(tokenAssuranceLevel("Bearer not-a-token"), null);
  assertEquals(tokenAssuranceLevel(null), null);
  assert(hasVerifiedAdminSession(true, tokenWith({ aal: "aal2" })));
  assert(!hasVerifiedAdminSession(true, tokenWith({ aal: "aal1" })));
  assert(!hasVerifiedAdminSession(false, tokenWith({ aal: "aal2" })));
});

Deno.test("a conversation must end with the caller's own turn", () => {
  assert(endsWithUserMessage([{ role: "assistant", content: "a" }, { role: "user", content: "b" }]));
  assert(!endsWithUserMessage([{ role: "user", content: "a" }, { role: "assistant", content: "b" }]));
  assert(!endsWithUserMessage([{ role: "system", content: "a" }]));
  assert(!endsWithUserMessage([]));
  assert(!endsWithUserMessage("user"));
});

Deno.test("organisation and user labels are kept only for the verified caller", () => {
  const scopes = new Set(["11111111-1111-1111-1111-111111111111"]);
  assertEquals(trustedScopeId("11111111-1111-1111-1111-111111111111", scopes), "11111111-1111-1111-1111-111111111111");
  assertEquals(trustedScopeId("22222222-2222-2222-2222-222222222222", scopes), null);
  assertEquals(trustedScopeId("11111111-1111-1111-1111-111111111111", new Set()), null);
  assertEquals(trustedScopeId(null, scopes), null);
  assertEquals(trustedUserId("user-a", "user-a"), "user-a");
  assertEquals(trustedUserId("user-b", "user-a"), null);
  assertEquals(trustedUserId("user-a", null), null);
});

Deno.test("a visit session is continued only by whoever started it", () => {
  const anon = { user_id: null, anonymous_id: "visitor-1" };
  assert(canUseTrackingSession(anon, { userId: null, anonymousId: "visitor-1" }));
  assert(!canUseTrackingSession(anon, { userId: null, anonymousId: "visitor-2" }));
  assert(!canUseTrackingSession(anon, { userId: null, anonymousId: null }));
  assert(!canUseTrackingSession({ user_id: null, anonymous_id: null }, { userId: null, anonymousId: null }));
  assert(!canUseTrackingSession(anon, { userId: "user-a", anonymousId: "visitor-1" }));
  const owned = { user_id: "user-a", anonymous_id: "visitor-1" };
  assert(canUseTrackingSession(owned, { userId: "user-a", anonymousId: "other" }));
  assert(!canUseTrackingSession(owned, { userId: "user-b", anonymousId: "visitor-1" }));
  assert(!canUseTrackingSession(owned, { userId: null, anonymousId: "visitor-1" }));
});

Deno.test("the person who started a workflow run cannot approve it", () => {
  assert(!canDecideOwnRunApproval("user-a", "user-a", "approve"));
  assert(canDecideOwnRunApproval("user-a", "user-a", "reject"));
  assert(canDecideOwnRunApproval("user-a", "user-b", "approve"));
  assert(canDecideOwnRunApproval(null, "user-b", "approve"));
});

Deno.test("an upload is refused when the stored file is larger than declared", () => {
  assertEquals(uploadedObjectProblem(1000, 1000, 5000), null);
  assertEquals(uploadedObjectProblem(1000, 900, 5000), null);
  assertEquals(uploadedObjectProblem(1000, 1001, 5000), "larger_than_declared");
  assertEquals(uploadedObjectProblem(9000, 6000, 5000), "too_large");
  assertEquals(uploadedObjectProblem(1000, null, 5000), "size_unknown");
});

Deno.test("an organisation admin cannot take ownership or change the owner", () => {
  const admin = { actorRole: "admin", isPlatformAdmin: false };
  assertEquals(orgMembershipChangeProblem({ ...admin, targetRole: "admin", newRole: "owner" }), "owner_only");
  assertEquals(orgMembershipChangeProblem({ ...admin, targetRole: "member", newRole: "owner" }), "owner_only");
  assertEquals(orgMembershipChangeProblem({ ...admin, targetRole: "owner", newRole: "viewer" }), "owner_only");
  assertEquals(orgMembershipChangeProblem({ ...admin, targetRole: "owner", newRole: null }), "owner_only");
  assertEquals(orgMembershipChangeProblem({ ...admin, targetRole: "member", newRole: "editor" }), null);
  assertEquals(orgMembershipChangeProblem({ ...admin, targetRole: "viewer", newRole: null }), null);
  const owner = { actorRole: "owner", isPlatformAdmin: false };
  assertEquals(orgMembershipChangeProblem({ ...owner, targetRole: "admin", newRole: "owner" }), null);
  assertEquals(orgMembershipChangeProblem({ ...owner, targetRole: "owner", newRole: null }), null);
  assertEquals(orgMembershipChangeProblem({ actorRole: "member", isPlatformAdmin: false, targetRole: "viewer", newRole: "member" }), "not_allowed");
  assertEquals(orgMembershipChangeProblem({ actorRole: null, isPlatformAdmin: false, targetRole: "viewer", newRole: "owner" }), "not_allowed");
  assertEquals(orgMembershipChangeProblem({ actorRole: null, isPlatformAdmin: true, targetRole: "owner", newRole: "owner" }), null);
});

Deno.test("an address gets one unanswered invitation and a workspace has a ceiling", () => {
  assertEquals(pendingInviteProblem([], "new@example.com", 20), null);
  assertEquals(pendingInviteProblem(["A@Example.com"], " a@example.com ", 20), "already_invited");
  assertEquals(pendingInviteProblem(Array.from({ length: 20 }, (_, i) => `p${i}@example.com`), "new@example.com", 20), "too_many_pending");
  assertEquals(pendingInviteProblem(Array.from({ length: 19 }, (_, i) => `p${i}@example.com`), "new@example.com", 20), null);
});

Deno.test("copied request data skips keys that change an object's behaviour", () => {
  assert(isUnsafeObjectKey("__proto__"));
  assert(isUnsafeObjectKey("constructor"));
  assert(isUnsafeObjectKey("prototype"));
  assert(!isUnsafeObjectKey("proto"));
  assert(!isUnsafeObjectKey("name"));
});

Deno.test("only a plain UUID is accepted as an identifier for a filter", () => {
  assert(isUuid("cef8b227-cfd9-4dc6-9dcc-d2c45d2748a9"));
  assert(!isUuid("cef8b227-cfd9-4dc6-9dcc-d2c45d2748a9,tenant_id.not.is.null"));
  assert(!isUuid("x),or(tenant_id.not.is.null"));
  assert(!isUuid(""));
  assert(!isUuid(null));
  assert(!isUuid(42));
});
