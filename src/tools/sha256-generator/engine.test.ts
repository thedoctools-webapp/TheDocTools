// @vitest-environment node
import { describe, expect, it } from "vitest";
import { run } from "./engine";
import { silentLogger } from "../types";

const context = (signal = new AbortController().signal, progress: number[] = []) => ({
  signal,
  logger: silentLogger,
  onProgress: (value: number) => progress.push(value),
});

describe("sha256-generator engine", () => {
  it("matches the SHA-256 known-answer vector for empty text", async () => {
    const result = await run("", {}, context());
    expect(result.ok).toBe(true);
    if (!("error" in result)) expect(result.data).toBe("e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855");
  });

  it("matches the SHA-256 known-answer vector for abc and completes progress", async () => {
    const progress: number[] = [];
    const result = await run("abc", {}, context(undefined, progress));
    expect(result.ok).toBe(true);
    if (!("error" in result)) {
      expect(result.data).toBe("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
      expect(result.stats.bytesIn).toBe(3);
      expect(result.stats.bytesOut).toBe(64);
    }
    expect(progress.at(-1)).toBe(100);
  });

  it("uses UTF-8 bytes for non-ASCII input", async () => {
    const result = await run("雪", {}, context());
    expect(result.ok).toBe(true);
    if (!("error" in result)) expect(result.stats.bytesIn).toBe(3);
  });

  it("returns a cancelled result for an aborted run", async () => {
    const controller = new AbortController();
    controller.abort();
    const result = await run("abc", {}, context(controller.signal));
    expect(result.ok).toBe(false);
    if ("error" in result) expect(result.error.code).toBe("cancelled");
  });
});