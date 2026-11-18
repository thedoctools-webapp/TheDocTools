// @vitest-environment node
import { describe, expect, it } from "vitest";
import { run } from "./engine";
import { silentLogger } from "../types";

const context = (signal = new AbortController().signal) => ({ signal, logger: silentLogger, onProgress: () => undefined });

describe("url-encoder engine", () => {
  it("percent-encodes reserved and Unicode characters", async () => {
    const result = await run("hello world/こんにちは", {}, context());
    expect(result).toMatchObject({ ok: true, data: "hello%20world%2F%E3%81%93%E3%82%93%E3%81%AB%E3%81%A1%E3%81%AF" });
  });

  it("reports UTF-8 input and output sizes", async () => {
    const result = await run("🌍", {}, context());
    expect(result).toMatchObject({ ok: true, stats: { bytesIn: 4, bytesOut: 12 } });
  });

  it("returns cancellation when the signal is already aborted", async () => {
    const controller = new AbortController();
    controller.abort();
    expect(await run("hello", {}, context(controller.signal))).toMatchObject({ ok: false, error: { code: "cancelled" } });
  });
});