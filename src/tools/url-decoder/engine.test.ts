// @vitest-environment node
import { describe, expect, it } from "vitest";
import { run } from "./engine";
import { silentLogger } from "../types";

const context = (signal = new AbortController().signal) => ({ signal, logger: silentLogger, onProgress: () => undefined });

describe("url-decoder engine", () => {
  it("decodes percent-encoded reserved and Unicode characters", async () => {
    const result = await run("hello%20world%2F%E3%81%93%E3%82%93%E3%81%AB%E3%81%A1%E3%81%AF", {}, context());
    expect(result).toMatchObject({ ok: true, data: "hello world/こんにちは" });
  });

  it("rejects malformed percent escapes instead of swallowing the error", async () => {
    expect(await run("bad%2", {}, context())).toMatchObject({ ok: false, error: { code: "invalid_input" } });
  });

  it("returns cancellation when the signal is already aborted", async () => {
    const controller = new AbortController();
    controller.abort();
    expect(await run("hello%20world", {}, context(controller.signal))).toMatchObject({ ok: false, error: { code: "cancelled" } });
  });
});