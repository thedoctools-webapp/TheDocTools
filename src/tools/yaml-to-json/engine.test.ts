// @vitest-environment node
import { describe, expect, it } from "vitest";
import { run } from "./engine";
import { silentLogger } from "../types";

const context = (signal = new AbortController().signal) => ({ signal, logger: silentLogger, onProgress: () => undefined });

describe("yaml-to-json engine", () => {
  it("converts nested maps, lists and scalars", async () => {
    const result = await run("name: Ana\nage: 30\nactive: true\naddress:\n  city: Lyon\ntags:\n  - a\n  - b\nnote: null\n", {}, context());
    expect(result).toMatchObject({ ok: true });
    if (result.ok === true) expect(JSON.parse(result.data)).toEqual({ name: "Ana", age: 30, active: true, address: { city: "Lyon" }, tags: ["a", "b"], note: null });
  });

  it("asks for corrected input on invalid or empty YAML", async () => {
    expect(await run("key: [unclosed", {}, context())).toMatchObject({ ok: false, error: { code: "invalid_input" } });
    expect(await run("   ", {}, context())).toMatchObject({ ok: false, error: { code: "invalid_input" } });
  });

  it("returns cancellation when the signal is already aborted", async () => {
    const controller = new AbortController();
    controller.abort();
    expect(await run("a: 1", {}, context(controller.signal))).toMatchObject({ ok: false, error: { code: "cancelled" } });
  });
});
