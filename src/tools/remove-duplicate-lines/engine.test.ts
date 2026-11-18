// @vitest-environment node
import { describe, expect, it } from "vitest";
import { removeDuplicateLines, run } from "./engine";
import { silentLogger } from "../types";

const context = (signal = new AbortController().signal) => ({ signal, logger: silentLogger, onProgress: () => undefined });

describe("remove-duplicate-lines engine", () => {
  it("keeps the first original line, compares trimmed values, and preserves blank lines", () => {
    expect(removeDuplicateLines("alpha\n beta \n\nalpha\nbeta\n" )).toEqual({ output: "alpha\n beta \n\n", removed: 2 });
  });

  it("keeps differently cased lines distinct", () => {
    expect(removeDuplicateLines("Word\nword").output).toBe("Word\nword");
  });

  it("reports cancellation", async () => {
    const controller = new AbortController();
    controller.abort();
    expect(await run("a\na", {}, context(controller.signal))).toMatchObject({ ok: false, error: { code: "cancelled" } });
  });
});