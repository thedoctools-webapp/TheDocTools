// @vitest-environment node
import { describe, expect, it } from "vitest";
import { run } from "./engine";
import { silentLogger } from "../types";

const context = (signal = new AbortController().signal) => ({ signal, logger: silentLogger, onProgress: () => undefined });

describe("sentence-counter engine", () => {
  it("returns sentence count and length statistics", async () => {
    expect(await run("Hello world. This is a test!", {}, context())).toMatchObject({
      ok: true,
      data: "Sentences: 2\nAverage words per sentence: 3.0\nLongest sentence: 4 words\nShortest sentence: 2 words",
    });
  });

  it("reports cancellation", async () => {
    const controller = new AbortController();
    controller.abort();
    expect(await run("hello", {}, context(controller.signal))).toMatchObject({ ok: false, error: { code: "cancelled" } });
  });
});