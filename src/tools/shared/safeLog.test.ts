// @vitest-environment node
import { describe, expect, it } from "vitest";
import { safeError } from "./safeLog";

describe("what tools hand to the error reporter", () => {
  it("keeps the error kind and code places, and drops the message that may quote a document", () => {
    const e = new TypeError('Unexpected text "SECRET SALARY 9000" in payroll.docx\nsecond line SECRET');
    const safe = safeError(e)!;
    expect(safe.name).toBe("TypeError");
    expect(safe.message).toBe("TypeError");
    expect(safe.stack).not.toContain("SECRET");
    expect(safe.stack).not.toContain("payroll");
    expect(safe.stack!.split("\n").length).toBeGreaterThan(1);
  });
  it("keeps Firefox-style frames and hands on nothing for a value that is not an error", () => {
    const e = new Error("name.pdf is secret");
    e.stack = "run@http://localhost/src/a.ts:10:5\nname.pdf is secret\nstart@http://localhost/src/b.ts:2:1";
    expect(safeError(e)!.stack).toBe("Error\nrun@http://localhost/src/a.ts:10:5\nstart@http://localhost/src/b.ts:2:1");
    expect(safeError({ name: "payroll.docx" })).toBeUndefined();
    expect(safeError("payroll.docx")).toBeUndefined();
  });
});
