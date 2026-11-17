// @vitest-environment node
import { describe, expect, it } from "vitest";
import { run } from "./engine";
import { silentLogger } from "../types";

const context = (signal = new AbortController().signal) => ({ signal, logger: silentLogger, onProgress: () => undefined });

describe("sha512-generator engine", () => {
  it("matches the SHA-512 known-answer vector for abc", async () => {
    const result = await run("abc", {}, context());
    expect(result.ok).toBe(true);
    if (!("error" in result)) {
      expect(result.data).toBe("ddaf35a193617abacc417349ae20413112e6fa4e89a97ea20a9eeee64b55d39a2192992a274fc1a836ba3c23a3feebbd454d4423643ce80e2a9ac94fa54ca49f");
    }
  });

  it("produces a digest of the documented 128-character length", async () => {
    const result = await run("DocTools", {}, context());
    expect(result.ok).toBe(true);
    if (!("error" in result)) expect(result.data).toHaveLength(128);
  });
});