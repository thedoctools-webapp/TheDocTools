// @vitest-environment node
import { describe, expect, it } from "vitest";
import { MAX_OUTPUT_BYTES, MAX_REPEATS, repeatText, run } from "./engine";
import { silentLogger } from "../types";

const context = (signal = new AbortController().signal) => ({ signal, logger: silentLogger, onProgress: () => undefined });

describe("text-repeater engine", () => {
  it("uses the requested separator and repeats exactly the requested count", () => {
    expect(repeatText("Hi", 3, ", ")).toBe("Hi, Hi, Hi");
    expect(repeatText("x", 1, "none")).toBe("x");
  });

  it("caps repetition at 1,000", () => {
    expect(repeatText("x", MAX_REPEATS + 1, "none")).toHaveLength(1000);
  });

  it("rejects output larger than 1 MB", async () => {
    const result = await run("x".repeat(MAX_OUTPUT_BYTES), { count: 2, separator: "none" }, context());
    expect(result).toMatchObject({ ok: false, error: { code: "invalid_input" } });
  });

  it("reports cancellation", async () => {
    const controller = new AbortController();
    controller.abort();
    expect(await run("x", { count: 2, separator: "\n" }, context(controller.signal))).toMatchObject({ ok: false, error: { code: "cancelled" } });
  });
});