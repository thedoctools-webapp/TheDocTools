import { InvalidTextInput } from "./textTransform";

const BASE58_ALPHABET = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";

function bytesToText(bytes: Uint8Array, what: string): string {
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    throw new InvalidTextInput(`This ${what} decodes to bytes that are not readable text (not valid UTF-8), so it cannot be shown as text.`);
  }
}

/** Base58 (Bitcoin alphabet) of the text's UTF-8 bytes. Leading zero bytes become leading "1" characters. */
export function encodeBase58(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let zeros = 0;
  while (zeros < bytes.length && bytes[zeros] === 0) zeros++;
  let value = 0n;
  for (const byte of bytes) value = value * 256n + BigInt(byte);
  let digits = "";
  while (value > 0n) { digits = BASE58_ALPHABET[Number(value % 58n)] + digits; value /= 58n; }
  return "1".repeat(zeros) + digits;
}

/** Decodes Base58 (Bitcoin alphabet) back to text. Surrounding whitespace and line breaks are ignored. */
export function decodeBase58(input: string): string {
  const text = input.replace(/\s+/g, "");
  if (!text) throw new InvalidTextInput("Enter Base58 text to decode.");
  let zeros = 0;
  while (zeros < text.length && text[zeros] === "1") zeros++;
  let value = 0n;
  for (let i = 0; i < text.length; i++) {
    const index = BASE58_ALPHABET.indexOf(text[i]);
    if (index === -1) throw new InvalidTextInput(`"${text[i]}" (character ${i + 1}) is not a Base58 character. Base58 leaves out 0, O, I and l.`);
    value = value * 58n + BigInt(index);
  }
  const tail: number[] = [];
  while (value > 0n) { tail.push(Number(value & 0xffn)); value >>= 8n; }
  const bytes = new Uint8Array(zeros + tail.length);
  for (let i = 0; i < tail.length; i++) bytes[zeros + i] = tail[tail.length - 1 - i];
  return bytesToText(bytes, "Base58 text");
}

/** Lower-case hex of the text's UTF-8 bytes, one byte per pair, separated by spaces. */
export function textToHex(text: string): string {
  return Array.from(new TextEncoder().encode(text), (byte) => byte.toString(16).padStart(2, "0")).join(" ");
}

/** Reads hex pairs back to text. Spaces, line breaks, commas, colons and 0x prefixes between bytes are ignored. */
export function hexToText(input: string): string {
  const digits = input.replace(/0x/gi, "").replace(/[\s,:]+/g, "");
  if (!digits) throw new InvalidTextInput("Enter hex digits to decode.");
  const bad = digits.match(/[^0-9a-f]/i);
  if (bad) throw new InvalidTextInput(`"${bad[0]}" is not a hex digit. Hex uses 0-9 and a-f.`);
  if (digits.length % 2 !== 0) throw new InvalidTextInput(`Hex needs two digits per byte, but there are ${digits.length} digits. Check for a missing digit.`);
  const bytes = new Uint8Array(digits.length / 2);
  for (let i = 0; i < bytes.length; i++) bytes[i] = parseInt(digits.slice(i * 2, i * 2 + 2), 16);
  return bytesToText(bytes, "hex");
}

/** Eight binary digits per UTF-8 byte, separated by spaces. */
export function textToBinary(text: string): string {
  return Array.from(new TextEncoder().encode(text), (byte) => byte.toString(2).padStart(8, "0")).join(" ");
}

/** Reads binary back to text: groups of up to 8 digits separated by spaces, or one unbroken run in multiples of 8. */
export function binaryToText(input: string): string {
  const groups = input.trim().split(/\s+/).filter(Boolean);
  if (!groups.length) throw new InvalidTextInput("Enter binary digits to decode.");
  const bad = groups.join("").match(/[^01]/);
  if (bad) throw new InvalidTextInput(`"${bad[0]}" is not a binary digit. Binary uses only 0 and 1.`);
  let bits: string[];
  if (groups.length === 1) {
    if (groups[0].length % 8 !== 0) throw new InvalidTextInput(`Binary needs eight digits per byte, but there are ${groups[0].length} digits. Check for a missing digit, or separate the bytes with spaces.`);
    bits = groups[0].match(/.{8}/g) ?? [];
  } else {
    const long = groups.findIndex((group) => group.length > 8);
    if (long !== -1) throw new InvalidTextInput(`Group ${long + 1} has ${groups[long].length} digits. Each group is one byte and can have at most 8.`);
    bits = groups;
  }
  return bytesToText(Uint8Array.from(bits, (group) => parseInt(group, 2)), "binary");
}
