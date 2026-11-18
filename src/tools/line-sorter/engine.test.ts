// @vitest-environment node
import { describe, expect, it } from "vitest";
import { sortLines, run, type LineSortOptions } from "./engine";
import { silentLogger } from "../types";

const context = (signal = new AbortController().signal) => ({ signal, logger: silentLogger, onProgress: () => undefined });
const defaultOptions: LineSortOptions = { mode: "ascending", unique: false, caseSensitive: true };

describe("line-sorter engine", () => {
  it("sorts both directions and can ignore case", () => {
    expect(sortLines("beta\nAlpha\nalpha", defaultOptions)).toBe("alpha\nAlpha\nbeta");
    expect(sortLines("beta\nAlpha\nalpha", { ...defaultOptions, mode: "descending", caseSensitive: false })).toBe("beta\nalpha\nAlpha");
  });

  it("removes duplicate lines when requested", () => {
    expect(sortLines("b\na\nb", { ...defaultOptions, unique: true })).toBe("a\nb");
  });

  it("shuffles all lines exactly once", () => {
    const result = sortLines("a\nb\nc\nd", { ...defaultOptions, mode: "shuffle" }, {
      getRandomValues<T extends ArrayBufferView>(array: T): T {
        const values = array as unknown as Uint32Array;
        values[0] = 1;
        return array;
      },
    });
    expect(result.split("\n").sort()).toEqual(["a", "b", "c", "d"]);
  });

  it("returns cancellation when the signal is already aborted", async () => {
    const controller = new AbortController();
    controller.abort();
    expect(await run("a\nb", defaultOptions, context(controller.signal))).toMatchObject({ ok: false, error: { code: "cancelled" } });
  });
});