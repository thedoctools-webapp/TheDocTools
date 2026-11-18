// @vitest-environment node
import { describe, expect, it } from "vitest";
import { run } from "./engine";
import { silentLogger } from "../types";

const context = (signal = new AbortController().signal) => ({ signal, logger: silentLogger, onProgress: () => undefined });

describe("string-unescape engine", () => {
  it("decodes the supported escape sequences and reverses the matching encoder", async () => {
    const escaped = 'line 1\\n\\"quoted\\" \\\\path\\t\\x01';
    const result = await run(escaped, {}, context());
    expect(result).toMatchObject({ ok: true, data: 'line 1\n"quoted" \\path\t\u0001' });
  });

  it("rejects incomplete or unknown escapes with a clear input error", async () => {
    expect(await run("trailing\\", {}, context())).toMatchObject({ ok: false, error: { code: "invalid_input" } });
    expect(await run("\\q", {}, context())).toMatchObject({ ok: false, error: { code: "invalid_input" } });
    expect(await run("\\xG0", {}, context())).toMatchObject({ ok: false, error: { code: "invalid_input" } });
  });

  it("returns cancellation when the signal is already aborted", async () => {
    const controller = new AbortController();
    controller.abort();
    expect(await run("hello\\nworld", {}, context(controller.signal))).toMatchObject({ ok: false, error: { code: "cancelled" } });
  });
});