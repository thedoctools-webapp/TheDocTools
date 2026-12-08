// @vitest-environment node
import { describe, expect, it } from "vitest";
import { silentLogger } from "../types";
import { binaryToText, decodeBase58, encodeBase58, hexToText, textToBinary, textToHex } from "./byteTextCodec";
import { morseToText, textToMorse } from "./morseCode";
import { caesarShift, run as runCaesar } from "../caesar-cipher/engine";
import { reverseWords } from "../reverse-words/engine";
import { run as runHex } from "../hex-text-converter/engine";
import { run as runBinary } from "../binary-text-converter/engine";
import { run as runBase58Decode } from "../base58-decoder/engine";
import { run as runMorse } from "../text-to-morse/engine";

const ctx = () => ({ signal: new AbortController().signal, logger: silentLogger, onProgress: () => undefined });
const SAMPLE = "Grüße, 世界! 😀\n  two  spaces";

describe("Base58", () => {
  it("matches known answers for the Bitcoin alphabet", () => {
    expect(encodeBase58("Hello World!")).toBe("2NEpo7TZRRrLZSi2U");
    expect(encodeBase58("The quick brown fox jumps over the lazy dog.")).toBe("USm3fpXnKG5EUBx2ndxBDMPVciP5hGey2Jh4NDv6gmeo1LkMeiKrLJUUBk6Z");
    expect(decodeBase58("2NEpo7TZRRrLZSi2U")).toBe("Hello World!");
  });
  it("keeps leading zero bytes and round-trips any text", () => {
    expect(encodeBase58("\0\0a")).toBe("112g");
    expect(decodeBase58("112g")).toBe("\0\0a");
    expect(decodeBase58(encodeBase58(SAMPLE))).toBe(SAMPLE);
    expect(encodeBase58("")).toBe("");
  });
  it("ignores line breaks, and names a wrong character instead of returning it as the result", async () => {
    expect(decodeBase58(" 2NEpo7TZ\nRRrLZSi2U \n")).toBe("Hello World!");
    expect(() => decodeBase58("2NEpo0")).toThrow(/"0" \(character 6\)/);
    expect(await runBase58Decode("abc l", {}, ctx())).toMatchObject({ ok: false, error: { code: "invalid_input" } });
  });
  it("refuses bytes that are not text", () => {
    expect(() => decodeBase58("5Q")).toThrow(/not readable text/); // 0xFF
  });
});

describe("hex", () => {
  it("writes UTF-8 bytes and reads them back exactly", () => {
    expect(textToHex("Hi é")).toBe("48 69 20 c3 a9");
    expect(hexToText(textToHex(SAMPLE))).toBe(SAMPLE);
  });
  it("accepts common separators and prefixes", () => {
    expect(hexToText("48656c6c6f")).toBe("Hello");
    expect(hexToText("0x48, 0x65:6C\n6c 6F")).toBe("Hello");
  });
  it("never guesses the direction: hex-looking text is encoded unless decode is chosen", async () => {
    expect(await runHex("cafe", { direction: "encode" }, ctx())).toMatchObject({ ok: true, data: "63 61 66 65" });
    expect(await runHex("c3a9", { direction: "decode" }, ctx())).toMatchObject({ ok: true, data: "é" });
  });
  it("reports odd lengths, wrong digits and non-text bytes", () => {
    expect(() => hexToText("486")).toThrow(/3 digits/);
    expect(() => hexToText("4g")).toThrow(/"g"/);
    expect(() => hexToText("ff")).toThrow(/not readable text/);
  });
});

describe("binary", () => {
  it("writes UTF-8 bytes and reads them back exactly", () => {
    expect(textToBinary("Hi")).toBe("01001000 01101001");
    expect(binaryToText(textToBinary(SAMPLE))).toBe(SAMPLE);
    expect(binaryToText("0100100001101001")).toBe("Hi");
    expect(binaryToText("1001000 1101001")).toBe("Hi");
  });
  it("never guesses the direction", async () => {
    expect(await runBinary("1010", { direction: "encode" }, ctx())).toMatchObject({ ok: true, data: "00110001 00110000 00110001 00110000" });
  });
  it("reports wrong digits and lengths", async () => {
    expect(() => binaryToText("0102")).toThrow(/"2"/);
    expect(() => binaryToText("0100100")).toThrow(/7 digits/);
    expect(() => binaryToText("010010001 01")).toThrow(/Group 1 has 9/);
    expect(await runBinary("abc", { direction: "decode" }, ctx())).toMatchObject({ ok: false, error: { code: "invalid_input" } });
  });
});

describe("Morse code", () => {
  it("encodes words and lines", () => {
    expect(textToMorse("SOS")).toBe("... --- ...");
    expect(textToMorse("Hello  World\nok?")).toBe(".... . .-.. .-.. --- / .-- --- .-. .-.. -..\n--- -.- ..--..");
  });
  it("decodes what it encodes, with slash or wide-space word gaps", () => {
    expect(morseToText(textToMorse("Hello, World! 73\nBye"))).toBe("HELLO, WORLD! 73\nBYE");
    expect(morseToText("... --- ...   ... --- ...")).toBe("SOS SOS");
    expect(morseToText("···  −−−  ···".replace(/ {2}/g, " "))).toBe("SOS");
  });
  it("names characters it cannot encode or decode instead of passing them through", async () => {
    expect(() => textToMorse("café 😀")).toThrow(/É 😀/);
    expect(() => morseToText("... ........")).toThrow(/"........"/);
    expect(() => morseToText("abc")).toThrow(/"a"/);
    expect(await runMorse("ñ", {}, ctx())).toMatchObject({ ok: false, error: { code: "invalid_input" } });
  });
});

describe("Caesar cipher", () => {
  it("shifts only A-Z and a-z and wraps", () => {
    expect(caesarShift("Hello, World! 123 é", 3)).toBe("Khoor, Zruog! 123 é");
    expect(caesarShift("xyz XYZ", 3)).toBe("abc ABC");
    expect(caesarShift(caesarShift(SAMPLE, 13), 13)).toBe(SAMPLE);
    expect(caesarShift(caesarShift(SAMPLE, 7), -7)).toBe(SAMPLE);
    expect(caesarShift("abc", 0)).toBe("abc");
  });
  it("rejects a shift outside -25 to 25 or a missing one", async () => {
    expect(await runCaesar("abc", { shift: 26 }, ctx())).toMatchObject({ ok: false, error: { code: "invalid_input" } });
    expect(await runCaesar("abc", { shift: Number.NaN }, ctx())).toMatchObject({ ok: false, error: { code: "invalid_input" } });
    expect(await runCaesar("abc", { shift: 1.5 }, ctx())).toMatchObject({ ok: false, error: { code: "invalid_input" } });
  });
});

describe("reverse words", () => {
  it("reverses words per line and leaves spacing and line breaks in place", () => {
    expect(reverseWords("one two three")).toBe("three two one");
    expect(reverseWords("  a  b\tc \r\n\r\nHello, world!")).toBe("  c  b\ta \r\n\r\nworld! Hello,");
    expect(reverseWords(reverseWords(SAMPLE))).toBe(SAMPLE);
  });
});
