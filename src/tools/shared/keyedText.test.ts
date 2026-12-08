// @vitest-environment node
import { describe, expect, it } from "vitest";
import { silentLogger } from "../types";
import { hmacHex, run as runHmac } from "../hmac-generator/engine";
import { xorCipher, run as runXor } from "../xor-encrypt/engine";
import { checkJwtExpiry, run as runExpiry } from "../jwt-expiry-checker/engine";

const ctx = () => ({ signal: new AbortController().signal, logger: silentLogger, onProgress: () => undefined });
const b64url = (value: unknown) => Buffer.from(JSON.stringify(value), "utf8").toString("base64url");
const token = (payload: unknown, signature = "sig") => `${b64url({ alg: "HS256", typ: "JWT" })}.${b64url(payload)}.${signature}`;

describe("HMAC generator", () => {
  it("matches the RFC 4231 and RFC 2202 known answers with the user's key", async () => {
    expect(await hmacHex("what do ya want for nothing?", { key: "Jefe", hash: "SHA-256" })).toBe("5bdcc146bf60754e6a042426089575c75a003f089d2739839dec58b964ec3843");
    expect(await hmacHex("what do ya want for nothing?", { key: "Jefe", hash: "SHA-1" })).toBe("effcdf6ae5eb2fa2d27416d5f184df9c259a7c79");
    expect(await hmacHex("what do ya want for nothing?", { key: "Jefe", hash: "SHA-512" })).toBe("164b7a7bfcf819e2e395fbe73b56e0a387bd64222e831fd610270cd7ea2505549758bf75c05a994a6d034f65f8f0e6fdcaeab1a34d4a6b4b636e070a38bce737");
  });
  it("gives a different result for a different key and refuses an empty key", async () => {
    expect(await hmacHex("m", { key: "a", hash: "SHA-256" })).not.toBe(await hmacHex("m", { key: "b", hash: "SHA-256" }));
    expect(await runHmac("m", { key: "", hash: "SHA-256" }, ctx())).toMatchObject({ ok: false, error: { code: "invalid_input" } });
  });
});

describe("XOR cipher", () => {
  const text = "Grüße, 世界! 😀\n  two  spaces";
  it("uses the user's key and decrypts back to the exact text", () => {
    expect(xorCipher("AB", { direction: "encrypt", key: "a" })).toBe("20 23");
    const hex = xorCipher(text, { direction: "encrypt", key: "kéy" });
    expect(xorCipher(hex, { direction: "decrypt", key: "kéy" })).toBe(text);
    expect(xorCipher(hex.replace(/ /g, "").toUpperCase(), { direction: "decrypt", key: "kéy" })).toBe(text);
    expect(xorCipher("AB", { direction: "encrypt", key: "b" })).not.toBe("20 23");
  });
  it("refuses an empty key, non-hex input and results that are not text", async () => {
    expect(await runXor("abc", { direction: "encrypt", key: "" }, ctx())).toMatchObject({ ok: false, error: { code: "invalid_input" } });
    expect(() => xorCipher("zz", { direction: "decrypt", key: "k" })).toThrow(/not a hex digit/);
    expect(() => xorCipher("9f", { direction: "decrypt", key: "a" })).toThrow(/does not decrypt/);
  });
});

describe("JWT expiry checker", () => {
  const now = 1_800_000_000;
  it("reports expired, not expired, not yet valid and missing expiry", () => {
    expect(checkJwtExpiry(token({ exp: now - 3600 }), now)).toContain("Status: Expired (1 h ago)");
    expect(checkJwtExpiry(token({ exp: now + 90000, iat: now }), now)).toContain("Status: Not expired (1 d 1 h left)");
    expect(checkJwtExpiry(token({ exp: now }), now)).toContain("Status: Expired");
    expect(checkJwtExpiry(token({ nbf: now + 120, exp: now + 999 }), now)).toContain("Status: Not yet valid (starts in 2 min)");
    expect(checkJwtExpiry(token({ sub: "1" }), now)).toContain("Status: No expiry claim");
    expect(checkJwtExpiry(token({ exp: "soon" }), now)).toContain("Status: Unknown");
  });
  it("never calls a token valid and says the signature was not verified", () => {
    const report = checkJwtExpiry(token({ exp: now + 60, name: "Zoë" }), now);
    expect(report).toContain("not verified");
    expect(report).not.toMatch(/\bVALID\b/i);
    expect(checkJwtExpiry(token({ exp: now + 60 }, ""), now)).toContain("Signature: missing");
  });
  it("reports a malformed token as invalid input instead of a result", async () => {
    expect(await runExpiry("not.a.jwt!", {}, ctx())).toMatchObject({ ok: false, error: { code: "invalid_input" } });
    expect(await runExpiry("abc", {}, ctx())).toMatchObject({ ok: false, error: { code: "invalid_input" } });
  });
});
