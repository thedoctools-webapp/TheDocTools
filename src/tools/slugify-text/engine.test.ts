// @vitest-environment node
import { describe, expect, it } from "vitest";
import { run, slugifyLine } from "./engine";
import { silentLogger } from "../types";

const context = (signal = new AbortController().signal) => ({ signal, logger: silentLogger, onProgress: () => undefined });

describe("slugify-text engine", () => {
  it("normalizes accents, punctuation, spaces, and repeated hyphens", () => {
    expect(slugifyLine("  Café au lait! -- Fresh  ")).toBe("cafe-au-lait-fresh");
  });

  it("creates one slug per input line", async () => {
    const result = await run("Hello World!\nCafé + Tea", {}, context());
    expect(result).toMatchObject({ ok: true, data: "hello-world\ncafe-tea", stats: { itemsIn: 2, itemsOut: 2 } });
  });

  it("returns cancellation when the signal is already aborted", async () => {
    const controller = new AbortController();
    controller.abort();
    expect(await run("text", {}, context(controller.signal))).toMatchObject({ ok: false, error: { code: "cancelled" } });
  });
});