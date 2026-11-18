// @vitest-environment node
import { describe, expect, it } from "vitest";
import { convertListToText, run } from "./engine";
import { silentLogger } from "../types";

const context = (signal = new AbortController().signal) => ({ signal, logger: silentLogger, onProgress: () => undefined });

describe("list-to-text engine", () => {
  it("removes common bullets and numbering while retaining list items", () => {
    expect(convertListToText("- alpha\n* beta\n• gamma\n1. delta\n2) epsilon")).toBe("alpha\nbeta\ngamma\ndelta\nepsilon");
  });

  it("removes unordered and ordered HTML list tags", () => {
    expect(convertListToText("<ul>\n<li>alpha</li>\n</ul>\n<ol><li>beta</li></ol>")).toBe("\nalpha\n\nbeta");
  });

  it("reports cancellation", async () => {
    const controller = new AbortController();
    controller.abort();
    expect(await run("- alpha", {}, context(controller.signal))).toMatchObject({ ok: false, error: { code: "cancelled" } });
  });
});