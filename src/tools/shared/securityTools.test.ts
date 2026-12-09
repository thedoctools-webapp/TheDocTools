// @vitest-environment node
import { describe, expect, it } from "vitest";
import { silentLogger } from "../types";
import { estimatePasswordStrength } from "./passwordStrength";
import { bytesToBase64Url } from "./randomBytesText";
import { generateSalt, run as runSalt } from "../salt-generator/engine";
import { generateTokens, run as runToken } from "../secure-token-generator/engine";
import { strengthReport, run as runStrength } from "../password-strength-analyzer/engine";
import { describeUuid, validateUuids } from "../uuid-validator/engine";
import { generatePasswordList, run as runList } from "../random-password-list/engine";

const ctx = () => ({ signal: new AbortController().signal, logger: silentLogger, onProgress: () => undefined });
const counting = (count: number) => Uint8Array.from({ length: count }, (_, i) => (i * 37 + 250) & 0xff);
const invalid = { ok: false, error: { code: "invalid_input" } };

describe("Salt Generator", () => {
  it("writes the same bytes as hex and Base64", () => {
    const out = generateSalt({ bytes: 8 }, () => Uint8Array.from([0, 1, 2, 250, 251, 252, 253, 255]));
    expect(out).toBe("Length: 8 bytes\n\nHex:\n000102fafbfcfdff\n\nBase64:\nAAEC+vv8/f8=");
  });
  it("makes a different salt each time and refuses sizes outside 8 to 256", async () => {
    expect(generateSalt({ bytes: 16 })).not.toBe(generateSalt({ bytes: 16 }));
    expect(await runSalt("", { bytes: 4 }, ctx())).toMatchObject(invalid);
    expect(await runSalt("", { bytes: Number.NaN }, ctx())).toMatchObject(invalid);
    expect(await runSalt("", { bytes: 257 }, ctx())).toMatchObject(invalid);
  });
});

describe("Secure Token Generator", () => {
  it("writes hex and URL-safe Base64 without padding", () => {
    expect(generateTokens({ bytes: 16, format: "hex", count: 1 }, counting)).toBe(Buffer.from(counting(16)).toString("hex"));
    expect(generateTokens({ bytes: 16, format: "base64url", count: 1 }, counting)).toBe(Buffer.from(counting(16)).toString("base64url"));
    expect(bytesToBase64Url(Uint8Array.from([251, 255, 254]))).toBe("-__-");
  });
  it("makes the asked number of distinct tokens of the asked size", () => {
    const list = generateTokens({ bytes: 32, format: "hex", count: 5 }).split("\n");
    expect(list).toHaveLength(5);
    expect(new Set(list).size).toBe(5);
    for (const token of list) expect(token).toMatch(/^[0-9a-f]{64}$/);
  });
  it("refuses tokens shorter than 16 bytes", async () => {
    expect(await runToken("", { bytes: 8, format: "hex", count: 1 }, ctx())).toMatchObject(invalid);
    expect(await runToken("", { bytes: 32, format: "hex", count: 0 }, ctx())).toMatchObject(invalid);
  });
});

describe("Password strength estimate", () => {
  it.each(["password", "Password1!", "P@ssw0rd!", "123456", "qwerty123", "Welcome2024", "aaaaaaaaaaaa", "abcdefgh12345678", "abcabcabcabc"])("rates %s as very weak", (password) => {
    expect(estimatePasswordStrength(password).level).toBe("Very weak");
  });
  it("rates a long random password as very strong and a short one lower", () => {
    expect(estimatePasswordStrength("k7#Qz!9vLp2@XwR4").level).toBe("Very strong");
    expect(estimatePasswordStrength("k7#Qz!").level).toBe("Weak");
  });
  it("counts a passphrase per word, not per letter", () => {
    const four = estimatePasswordStrength("correct horse battery staple");
    expect(four.bits).toBe(52);
    expect(four.level).toBe("Fair");
    expect(estimatePasswordStrength("correct horse battery staple window lantern").level).toBe("Strong");
  });
  it("never repeats the password in the report and refuses empty or multi-line input", async () => {
    const report = strengthReport("Tr0ub4dor&3xyz\n");
    expect(report).not.toContain("Tr0ub4dor");
    expect(report).toContain("Length: 14 characters");
    expect(await runStrength("", {}, ctx())).toMatchObject(invalid);
    expect(await runStrength("one\ntwo", {}, ctx())).toMatchObject(invalid);
  });
});

describe("UUID Validator", () => {
  it("reads version, variant and time from the RFC 9562 examples", () => {
    expect(describeUuid("C232AB00-9414-11EC-B3C8-9F6BDECED846")).toBe("Valid UUID\nCanonical form: c232ab00-9414-11ec-b3c8-9f6bdeced846\nVariant: RFC 9562 (standard)\nVersion: 1 (time-based)\nTime inside the UUID: 2022-02-22T19:22:22.000Z");
    expect(describeUuid("1ec9414c-232a-6b00-b3c8-9f6bdeced846")).toContain("Version: 6 (time-ordered)\nTime inside the UUID: 2022-02-22T19:22:22.000Z");
    expect(describeUuid("017f22e2-79b0-7cc3-98c4-dc0c0c07398f")).toContain("Version: 7 (Unix time-ordered)\nTime inside the UUID: 2022-02-22T19:22:22.000Z");
    expect(describeUuid("919108f7-52d1-4320-9bac-f847db4148a8")).toContain("Version: 4 (random)");
  });
  it("does not call a non-standard variant RFC, and names nil and max", () => {
    const legacy = describeUuid("550e8400-e29b-41d4-c716-446655440000");
    expect(legacy).toContain("Variant: Microsoft (legacy GUID)");
    expect(legacy).not.toContain("RFC");
    expect(describeUuid("00000000-0000-0000-0000-000000000000")).toContain("Nil UUID");
    expect(describeUuid("ffffffff-ffff-ffff-ffff-ffffffffffff")).toContain("Max UUID");
    expect(describeUuid("550e8400-e29b-f1d4-a716-446655440000")).toContain("15 (not a defined version)");
  });
  it("accepts braces, URN and no hyphens, and explains what is wrong otherwise", () => {
    expect(describeUuid("{550e8400-e29b-41d4-a716-446655440000}")).toContain("Valid UUID");
    expect(describeUuid("urn:uuid:550e8400-e29b-41d4-a716-446655440000")).toContain("Valid UUID");
    expect(describeUuid("550e8400e29b41d4a716446655440000")).toContain("Written without hyphens.");
    expect(describeUuid("550e8400-e29b-41d4-a716-44665544000")).toContain("It has 31 hex digits");
    expect(describeUuid("550e8400-e29b-41d4-a716-44665544000g")).toContain("characters other than");
    expect(describeUuid("550e84-00e29b-41d4-a716-446655440000")).toContain("hyphens are not in");
  });
  it("checks one UUID per line", () => {
    expect(validateUuids("919108f7-52d1-4320-9bac-f847db4148a8\nnope\n")).toMatch(/^1 of 2 lines are valid UUIDs/);
  });
});

describe("Random Password List", () => {
  it("makes distinct passwords that each hold all four character types", () => {
    const list = generatePasswordList({ count: 25, length: 12 }).split("\n");
    expect(list).toHaveLength(25);
    expect(new Set(list).size).toBe(25);
    for (const p of list) expect(p.length === 12 && /[a-z]/.test(p) && /[A-Z]/.test(p) && /[0-9]/.test(p) && /[^A-Za-z0-9]/.test(p)).toBe(true);
  });
  it("refuses sizes outside the limits", async () => {
    expect(await runList("", { count: 0, length: 16 }, ctx())).toMatchObject(invalid);
    expect(await runList("", { count: 5, length: 7 }, ctx())).toMatchObject(invalid);
    expect(await runList("", { count: 5, length: Number.NaN }, ctx())).toMatchObject(invalid);
  });
});
