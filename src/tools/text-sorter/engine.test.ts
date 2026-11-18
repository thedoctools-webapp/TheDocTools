// @vitest-environment node
import { describe, expect, it } from "vitest";
import { run, sortText } from "./engine";
import { silentLogger } from "../types";

const context = (signal = new AbortController().signal) => ({ signal, logger: silentLogger, onProgress: () => undefined });

describe("text-sorter engine", () => {
  it("sorts alphabetically, in reverse, and numerically while dropping blank lines", () => {
    expect(sortText("pear\n\napple\nbanana", "az")).toBe("apple\nbanana\npear");
    expect(sortText("pear\n\napple\nbanana", "za")).toBe("pear\nbanana\napple");
    expect(sortText("10\n2\n1", "num")).toBe("1\n2\n10");
  });

  it("reports cancellation", async () => {
    const controller = new AbortController();
    controller.abort();
    expect(await run("a\nb", { order: "az" }, context(controller.signal))).toMatchObject({ ok: false, error: { code: "cancelled" } });
  });
});