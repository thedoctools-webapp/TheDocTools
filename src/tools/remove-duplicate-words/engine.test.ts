// @vitest-environment node
import { describe, expect, it } from "vitest";
import { removeDuplicateWords, run } from "./engine";
import { silentLogger } from "../types";

const context = (signal = new AbortController().signal) => ({ signal, logger: silentLogger, onProgress: () => undefined });

describe("remove-duplicate-words engine", () => {
  it("removes later words case-insensitively and reports the number removed", () => {
    expect(removeDuplicateWords("Alpha beta ALPHA beta")).toEqual({ output: "Alpha beta\n\n--- Removed 2 duplicate words ---", removed: 2 });
  });

  it("reports cancellation", async () => {
    const controller = new AbortController();
    controller.abort();
    expect(await run("a a", {}, context(controller.signal))).toMatchObject({ ok: false, error: { code: "cancelled" } });
  });
});