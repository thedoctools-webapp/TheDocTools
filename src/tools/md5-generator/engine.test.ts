// @vitest-environment node
import { describe, expect, it } from "vitest";
import { run } from "./engine";
import { silentLogger } from "../types";

const context = (signal = new AbortController().signal) => ({ signal, logger: silentLogger, onProgress: () => undefined });

describe("md5-generator engine", () => {
  it("matches the MD5 known-answer vector for empty text", async () => {
    const result = await run("", {}, context());
    expect(result.ok).toBe(true);
    if (!("error" in result)) expect(result.data).toBe("d41d8cd98f00b204e9800998ecf8427e");
  });

  it("matches the MD5 known-answer vector for abc", async () => {
    const result = await run("abc", {}, context());
    expect(result.ok).toBe(true);
    if (!("error" in result)) expect(result.data).toBe("900150983cd24fb0d6963f7d28e17f72");
  });

  it("hashes UTF-8 text and reports the byte count", async () => {
    const result = await run("雪", {}, context());
    expect(result.ok).toBe(true);
    if (!("error" in result)) {
      expect(result.data).toBe("c4fccd8dd11f976ecc6c1e574569794a");
      expect(result.stats.bytesIn).toBe(3);
    }
  });
});