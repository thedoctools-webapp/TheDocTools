import { describe, expect, it } from "vitest";
import { ENTERPRISE_CONTACT_PATH, PAID_PLANS_VISIBLE } from "./paidPlans";

describe("paid plans switch", () => {
  it("keeps paid-plan pages and links hidden while all tools are free", () => {
    expect(PAID_PLANS_VISIBLE).toBe(false);
    expect(ENTERPRISE_CONTACT_PATH).toBe("/contact");
  });
});
