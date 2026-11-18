// @vitest-environment node
import { describe, expect, it } from "vitest";
import { cleanExtraSpaces, run } from "./engine";
import { silentLogger } from "../types";

const context = (signal = new AbortController().signal) => ({ signal, logger: silentLogger, onProgress: () => undefined });

describe("remove-extra-spaces engine", () => {
  it("collapses spaces and tabs, trims line edges, and retains two blank lines at most", () => {
    expect(cleanExtraSpaces("  hello\t\tworld  \n\n\n\n  next   ")).toBe("hello world\n\nnext");
  });

  it("reports cancellation", async () => {
    const controller = new AbortController();
    controller.abort();
    expect(await run("text", {}, context(controller.signal))).toMatchObject({ ok: false, error: { code: "cancelled" } });
  });
});