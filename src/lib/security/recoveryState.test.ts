import { beforeEach, describe, expect, it } from "vitest";
import {
  RECOVERY_MAX_AGE_MS,
  clearRecovery,
  isRecoveryActive,
  markRecovery,
} from "./recoveryState";

describe("password recovery state", () => {
  beforeEach(() => clearRecovery());

  it("is closed until a verified recovery link marks it", () => {
    expect(isRecoveryActive()).toBe(false);
    markRecovery(1_000);
    expect(isRecoveryActive(2_000)).toBe(true);
  });

  it("closes again after one hour", () => {
    markRecovery(1_000);
    expect(isRecoveryActive(1_000 + RECOVERY_MAX_AGE_MS)).toBe(true);
    expect(isRecoveryActive(1_001 + RECOVERY_MAX_AGE_MS)).toBe(false);
  });

  it("closes once the password has been changed or the user signs out", () => {
    markRecovery(1_000);
    clearRecovery();
    expect(isRecoveryActive(2_000)).toBe(false);
  });

  it("ignores a damaged saved value", () => {
    window.sessionStorage.setItem("doctools:password-recovery", "yes");
    expect(isRecoveryActive()).toBe(false);
  });
});
