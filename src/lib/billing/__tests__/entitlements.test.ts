// @vitest-environment node
import { describe, it, expect } from "vitest";
import {
  entitlementsFromPlan,
  FREE_ENTITLEMENTS,
  canUse,
} from "@/lib/billing/entitlements";

describe("entitlements", () => {
  it("defaults to free tier when plan is missing", () => {
    expect(FREE_ENTITLEMENTS.planCode).toBe("free");
    expect(canUse(FREE_ENTITLEMENTS, "premium")).toBe(false);
    expect(canUse(FREE_ENTITLEMENTS, "basic")).toBe(true);
  });

  it("gives no starter AI credits when an account has no plan", () => {
    expect(FREE_ENTITLEMENTS.aiCredits).toBe(0);
    expect(entitlementsFromPlan(undefined, undefined, null, undefined).aiCredits).toBe(0);
  });

  it("derives premium + ai from Pro plan features", () => {
    const ent = entitlementsFromPlan(
      "pro",
      "Pro",
      { tools: ["basic", "premium", "ai"], file_storage_gb: 50, priority_support: true },
      2000,
    );
    expect(canUse(ent, "premium")).toBe(true);
    expect(canUse(ent, "ai")).toBe(true);
    expect(canUse(ent, "api")).toBe(false);
    expect(canUse(ent, "priority_support")).toBe(true);
    expect(ent.aiCredits).toBe(2000);
    expect(ent.fileStorageGb).toBe(50);
  });

  it("enables api + sso for Business plan", () => {
    const ent = entitlementsFromPlan(
      "business",
      "Business",
      { tools: ["basic", "premium", "ai", "api"], sso: true, team_seats: 10 },
      10000,
    );
    expect(ent.apiAccess).toBe(true);
    expect(canUse(ent, "api")).toBe(true);
    expect(canUse(ent, "sso")).toBe(true);
    expect(ent.teamSeats).toBe(10);
  });
});
