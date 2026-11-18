// @vitest-environment node
import { describe, expect, it } from "vitest";
import { generateUuids, run, uuidFromBytes } from "./engine";
import { silentLogger } from "../types";

const ctx = () => ({ signal: new AbortController().signal, logger: silentLogger, onProgress: () => undefined });
const V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

describe("uuid-generator engine", () => {
  it("sets the version 4 and variant bits on fixed bytes", () => {
    expect(uuidFromBytes(new Uint8Array(16).fill(0xff))).toBe("ffffffff-ffff-4fff-bfff-ffffffffffff");
    expect(uuidFromBytes(new Uint8Array(16))).toBe("00000000-0000-4000-8000-000000000000");
  });

  it("generates the requested number of distinct v4 UUIDs", async () => {
    const r = await run("", { count: 100, uppercase: false }, ctx());
    if ("error" in r) throw new Error(r.error.message);
    const list = r.data.split("\n");
    expect(list).toHaveLength(100);
    expect(new Set(list).size).toBe(100);
    list.forEach((u) => expect(u).toMatch(V4));
  });

  it("uppercases when asked", () => {
    expect(generateUuids({ count: 1, uppercase: true }, () => new Uint8Array(16).fill(0xab))).toBe("ABABABAB-ABAB-4BAB-ABAB-ABABABABABAB");
  });

  it("rejects counts outside 1 to 100", async () => {
    expect(await run("", { count: 0, uppercase: false }, ctx())).toMatchObject({ ok: false, error: { code: "invalid_input" } });
    expect(await run("", { count: 101, uppercase: false }, ctx())).toMatchObject({ ok: false, error: { code: "invalid_input" } });
  });
});
