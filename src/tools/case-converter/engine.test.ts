// @vitest-environment node
import { describe, expect, it } from "vitest";
import { convertCase, run, type CaseMode } from "./engine";
import { silentLogger } from "../types";

const context = (signal = new AbortController().signal) => ({ signal, logger: silentLogger, onProgress: () => undefined });

describe("case-converter engine", () => {
  it.each([
    ["uppercase", "Hello 🌍" , "HELLO 🌍"],
    ["lowercase", "Hello WORLD", "hello world"],
    ["title", "hello world", "Hello World"],
    ["title", "élan vital über", "Élan Vital Über"],
    ["sentence", "élan. émile", "Élan. Émile"],
    ["sentence", "hello world. another line", "Hello world. Another line"],
    ["alternating", "a🌍bc", "a🌍bC"],
    ["inverse", "Hello 🌍", "hELLO 🌍"],
  ] as [CaseMode, string, string][])("converts %s case", (mode, input, expected) => {
    expect(convertCase(input, mode)).toBe(expected);
  });

  it("reports cancellation", async () => {
    const controller = new AbortController();
    controller.abort();
    expect(await run("text", { mode: "uppercase" }, context(controller.signal))).toMatchObject({ ok: false, error: { code: "cancelled" } });
  });
});