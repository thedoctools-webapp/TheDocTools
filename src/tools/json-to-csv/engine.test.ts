// @vitest-environment node
import { describe, expect, it } from "vitest";
import { run } from "./engine";
import { silentLogger } from "../types";

const context = (signal = new AbortController().signal) => ({ signal, logger: silentLogger, onProgress: () => undefined });

describe("json-to-csv engine", () => {
  it("collects columns across records and escapes CSV fields", async () => {
    const input = JSON.stringify([{ name: "Ada, Lovelace", note: 'said "hello"' }, { age: 37, name: "=1+1" }]);
    const result = await run(input, {}, context());
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data).toBe('\uFEFFname,note,age\r\n"Ada, Lovelace","said ""hello""",\r\n\'=1+1,,37\r\n');
    }
  });

  it("rejects invalid JSON and primitive array items", async () => {
    expect((await run("{bad}", {}, context()))).toMatchObject({ ok: false, error: { code: "invalid_input" } });
    expect((await run("[1,2]", {}, context()))).toMatchObject({ ok: false, error: { code: "invalid_input" } });
  });

  it("returns cancellation when requested", async () => {
    const controller = new AbortController();
    controller.abort();
    expect(await run("{}", {}, context(controller.signal))).toMatchObject({ ok: false, error: { code: "cancelled" } });
  });
});