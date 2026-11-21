import { assert, assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { canDecideWorkflowApproval, requirePlatformAdmin, type Caller } from "./authz.ts";

Deno.test("workflow approvals require an assigned approver or platform admin", () => {
  assert(!canDecideWorkflowApproval({
    userId: "user-a",
    approverId: null,
    matchesApproverRole: false,
    isPlatformAdmin: false,
  }));
  assert(canDecideWorkflowApproval({
    userId: "user-a",
    approverId: "user-a",
    matchesApproverRole: false,
    isPlatformAdmin: false,
  }));
  assert(canDecideWorkflowApproval({
    userId: "user-a",
    approverId: null,
    matchesApproverRole: true,
    isPlatformAdmin: false,
  }));
  assert(canDecideWorkflowApproval({
    userId: "user-a",
    approverId: null,
    matchesApproverRole: false,
    isPlatformAdmin: true,
  }));
});

Deno.test("platform admin guard rejects missing and non-admin callers", () => {
  assertEquals(requirePlatformAdmin(null)?.status, 401);
  const member: Caller = {
    userId: "user-a",
    email: null,
    isPlatformAdmin: false,
    isPlatformModerator: false,
  };
  assertEquals(requirePlatformAdmin(member)?.status, 403);
  assertEquals(requirePlatformAdmin({ ...member, isPlatformAdmin: true }), null);
});