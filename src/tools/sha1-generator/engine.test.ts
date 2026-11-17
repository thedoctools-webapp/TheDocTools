// @vitest-environment node
import { describe, expect, it } from "vitest";
import { run } from "./engine";
import { silentLogger } from "../types";

const context = (signal = new AbortController().signal) => ({ signal, logger: silentLogger, onProgress: () => undefined });

describe("sha1-generator engine", () => {
  it("matches the SHA-1 known-answer vector for abc", async () => {
    const result = await run("abc", {}, context());
    expect(result.ok).toBe(true);
    if (!("error" in result)) expect(result.data).toBe("a9993e364706816aba3e25717850c26c9cd0d89d");
  });

  it("produces a digest of the documented 40-character length", async () => {
    const result = await run("DocTools", {}, context());
    expect(result.ok).toBe(true);
    if (!("error" in result)) expect(result.data).toHaveLength(40);
  });
});