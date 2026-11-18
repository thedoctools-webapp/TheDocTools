// @vitest-environment node
import { describe, expect, it } from "vitest";
import { reverseText, run } from "./engine";
import { silentLogger } from "../types";

const context = (signal = new AbortController().signal) => ({ signal, logger: silentLogger, onProgress: () => undefined });

describe("text-reverser engine", () => {
  it("reverses code points without splitting emoji", () => {
    expect(reverseText("A🌍B", "characters")).toBe("B🌍A");
  });

  it("reverses words and lines while preserving their separators", () => {
    expect(reverseText("one two three", "words")).toBe("three two one");
    expect(reverseText("first\nsecond", "lines")).toBe("second\nfirst");
  });

  it("returns cancellation when the signal is already aborted", async () => {
    const controller = new AbortController();
    controller.abort();
    expect(await run("text", { mode: "characters" }, context(controller.signal))).toMatchObject({ ok: false, error: { code: "cancelled" } });
  });
});