import type { EngineContext, EngineResult } from "../types";
import { runTextTransform } from "../shared/textTransform";

export type UuidValidatorOptions = Record<string, never>;

const VERSIONS: Record<number, string> = {
  1: "1 (time-based)", 2: "2 (DCE security)", 3: "3 (name-based, MD5)", 4: "4 (random)",
  5: "5 (name-based, SHA-1)", 6: "6 (time-ordered)", 7: "7 (Unix time-ordered)", 8: "8 (custom)",
};
/** 100-nanosecond steps between 1582-10-15 and 1970-01-01. */
const GREGORIAN_OFFSET = 0x01b21dd213814000n;

function fromGregorian(ticks: bigint): string | null {
  const ms = Number((ticks - GREGORIAN_OFFSET) / 10000n);
  const date = new Date(ms);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

/** Describes one UUID. Invalid input is reported in the result, not thrown. */
export function describeUuid(raw: string): string {
  let text = raw.trim();
  const notes: string[] = [];
  if (/^urn:uuid:/i.test(text)) { text = text.slice(9); notes.push("Written as a URN (urn:uuid:)."); }
  if (text.startsWith("{") && text.endsWith("}")) { text = text.slice(1, -1); notes.push("Written with braces."); }
  let hex: string;
  if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(text)) hex = text.replace(/-/g, "").toLowerCase();
  else if (/^[0-9a-f]{32}$/i.test(text)) { hex = text.toLowerCase(); notes.push("Written without hyphens."); }
  else {
    const stripped = text.replace(/-/g, "");
    const reason = /[^0-9a-f-]/i.test(text) ? "It contains characters other than 0-9, a-f and hyphens."
      : stripped.length !== 32 ? `It has ${stripped.length} hex digits; a UUID has 32.`
      : "Its hyphens are not in the 8-4-4-4-12 positions.";
    return `Not a valid UUID\nReason: ${reason}\nExpected form: xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx`;
  }
  const canonical = `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
  const lines = ["Valid UUID", `Canonical form: ${canonical}`];
  if (/^0{32}$/.test(hex)) lines.push("Type: Nil UUID (all zeros)");
  else if (/^f{32}$/.test(hex)) lines.push("Type: Max UUID (all ones)");
  else {
    const variantDigit = parseInt(hex[16], 16);
    const version = parseInt(hex[12], 16);
    if (variantDigit >= 8 && variantDigit <= 11) {
      lines.push("Variant: RFC 9562 (standard)");
      lines.push(`Version: ${VERSIONS[version] ?? `${version} (not a defined version)`}`);
      let time: string | null = null;
      if (version === 1) time = fromGregorian(BigInt(`0x${hex.slice(13, 16)}${hex.slice(8, 12)}${hex.slice(0, 8)}`));
      if (version === 6) time = fromGregorian(BigInt(`0x${hex.slice(0, 12)}${hex.slice(13, 16)}`));
      if (version === 7) time = new Date(parseInt(hex.slice(0, 12), 16)).toISOString();
      if (time) lines.push(`Time inside the UUID: ${time}`);
    } else {
      lines.push(`Variant: ${variantDigit < 8 ? "NCS (reserved, pre-standard)" : variantDigit < 14 ? "Microsoft (legacy GUID)" : "Reserved for future use"}`);
      lines.push("Version: not defined for this variant");
    }
  }
  return [...lines, ...notes].join("\n");
}

export function validateUuids(input: string): string {
  const rows = input.split(/\r?\n/).map((row) => row.trim()).filter(Boolean);
  if (rows.length === 1) return describeUuid(rows[0]);
  const valid = rows.filter((row) => describeUuid(row).startsWith("Valid")).length;
  return [`${valid} of ${rows.length} lines are valid UUIDs`, ...rows.map((row, index) => `\nLine ${index + 1}: ${row}\n${describeUuid(row)}`)].join("\n");
}

export function run(input: string, _options: UuidValidatorOptions, ctx: EngineContext): Promise<EngineResult<string>> {
  return runTextTransform(input, validateUuids, ctx, { working: "Checking UUIDs", done: "Check complete", failed: "UUID check" });
}
