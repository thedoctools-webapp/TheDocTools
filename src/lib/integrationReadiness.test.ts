import { describe, expect, it } from "vitest";
import { integrationState } from "./integrationReadiness";
describe("verified integration states", () => {
  it("never treats configuration alone as a successful provider connection", () => {
    expect(integrationState()).toBe("not_connected");
    expect(integrationState({ configured: true, accessVerified: false })).toBe("verification_required");
  });
  it("requires real verification and successful synchronization timestamps", () => {
    expect(integrationState({ configured: true, accessVerified: true, verifiedAt: "invalid" })).toBe("configuration_required");
    expect(integrationState({ configured: true, accessVerified: true, verifiedAt: "2026-12-26T00:00:00Z" })).toBe("sync_pending");
    expect(integrationState({ configured: true, accessVerified: true, verifiedAt: "2026-12-26T00:00:00Z", lastSyncAt: "2026-12-26T00:01:00Z" })).toBe("connected");
  });
  it("shows failed synchronization rather than stale green status", () => {
    expect(integrationState({ configured: true, accessVerified: true, verifiedAt: "2026-12-26", lastSyncAt: "2026-12-26", lastError: "Provider access revoked" })).toBe("failed");
  });
});