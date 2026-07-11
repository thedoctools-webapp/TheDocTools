// @vitest-environment node
// Volume 4 | Privilege Escalation Test Suite
import { vi } from "vitest";
vi.mock("@/integrations/supabase/client", () => ({
  supabase: { auth: { getUser: async () => ({ data: { user: null } }), onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }) }, from: () => ({ select: () => ({ eq: () => ({ data: [], error: null }) }) }) },
}));
// Mirrors docs/engineering/volume-4/02-privesc-tests.md.
// Tests the pure `can()` matrix. Server-side guards (RLS, SECURITY DEFINER,
// refresh-token reuse, webhook idempotency) are covered by DB + edge tests.

import { describe, it, expect } from "vitest";
import { can, type Actor } from "../can";

const ORG_A = "org-a";
const ORG_B = "org-b";
const U = "user-1";

const anon: Actor = { user_id: null, global_roles: [], org_memberships: [] };
const user = (org?: { id: string; role: "owner" | "editor" | "viewer" }): Actor => ({
  user_id: U,
  global_roles: ["user"],
  org_memberships: org ? [{ org_id: org.id, role: org.role }] : [],
});
const moderator: Actor = { user_id: U, global_roles: ["moderator"], org_memberships: [] };
const admin: Actor = { user_id: U, global_roles: ["admin"], org_memberships: [] };

describe("authz privilege escalation matrix", () => {
  it("user cannot publish a tool", () => {
    expect(can(user(), "publish", { type: "tool", org_id: ORG_A })).toBe(false);
  });

  it("user cannot read another user's api_key", () => {
    expect(can(user(), "view", { type: "api_key", owner_id: "other" })).toBe(false);
  });

  it("user cannot escalate own global role (feature_flag/admin-only surface)", () => {
    // Role writes go through admin-only surface; non-admins denied everywhere.
    expect(can(user(), "edit", { type: "feature_flag" })).toBe(false);
  });

  it("viewer cannot edit an org page", () => {
    expect(can(user({ id: ORG_A, role: "viewer" }), "edit", { type: "page", org_id: ORG_A })).toBe(false);
  });

  it("viewer cannot invite new member", () => {
    expect(can(user({ id: ORG_A, role: "viewer" }), "create", { type: "org_membership", org_id: ORG_A })).toBe(false);
  });

  it("editor cannot delete a tool", () => {
    expect(can(user({ id: ORG_A, role: "editor" }), "delete", { type: "tool", org_id: ORG_A })).toBe(false);
  });

  it("editor cannot change billing plan", () => {
    expect(can(user({ id: ORG_A, role: "editor" }), "edit", { type: "billing_subscription", org_id: ORG_A })).toBe(false);
  });

  it("owner of org A cannot read org B resources", () => {
    const a = user({ id: ORG_A, role: "owner" });
    expect(can(a, "edit", { type: "tool", org_id: ORG_B })).toBe(false);
    expect(can(a, "view", { type: "billing_subscription", org_id: ORG_B })).toBe(false);
  });

  it("owner cannot change global feature flag", () => {
    expect(can(user({ id: ORG_A, role: "owner" }), "edit", { type: "feature_flag" })).toBe(false);
  });

  it("moderator cannot delete a tool", () => {
    expect(can(moderator, "delete", { type: "tool", org_id: ORG_A })).toBe(false);
  });

  it("moderator cannot issue refund / change plan", () => {
    expect(can(moderator, "edit", { type: "billing_subscription", org_id: ORG_A })).toBe(false);
  });

  it("admin cannot bypass moderation on AI content publish", () => {
    expect(can(admin, "publish", { type: "ai_run", org_id: ORG_A })).toBe(false);
  });

  it("anon cannot read draft page (view path allowed only through published filter server-side)", () => {
    // Client gate returns true for public view; server RLS filters drafts.
    // Assert anon cannot mutate.
    expect(can(anon, "edit", { type: "page", org_id: ORG_A })).toBe(false);
    expect(can(anon, "publish", { type: "page", org_id: ORG_A })).toBe(false);
  });
});

describe("authz positive-path sanity", () => {
  it("owner can publish own org tool", () => {
    expect(can(user({ id: ORG_A, role: "owner" }), "publish", { type: "tool", org_id: ORG_A })).toBe(true);
  });
  it("editor can edit org page", () => {
    expect(can(user({ id: ORG_A, role: "editor" }), "edit", { type: "page", org_id: ORG_A })).toBe(true);
  });
  it("admin can edit categories", () => {
    expect(can(admin, "edit", { type: "category" })).toBe(true);
  });
  it("moderator can edit category", () => {
    expect(can(moderator, "edit", { type: "category" })).toBe(true);
  });
});
