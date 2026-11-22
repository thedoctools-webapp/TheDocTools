import { assert, assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import {
  canDecideApprovalIndependently,
  canInitializeProvisionedProfile,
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