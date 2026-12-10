// @vitest-environment node
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const responseHeaders = readFileSync(new URL("../../public/_headers", import.meta.url), "utf8");
const permissionsPolicy = responseHeaders
  .split(/\r?\n/)
  .find((line) => line.trimStart().startsWith("Permissions-Policy:")) ?? "";

describe("first-party media permissions", () => {
  it("allows camera and microphone only on the app's own site", () => {
    expect(permissionsPolicy).toMatch(/(?:^|,\s*)camera=\(self\)(?:,|$)/);
    expect(permissionsPolicy).toMatch(/(?:^|,\s*)microphone=\(self\)(?:,|$)/);
    expect(permissionsPolicy).not.toMatch(/(?:^|,\s*)(?:camera|microphone)=\(\)/);
  });
});