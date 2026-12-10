import type { EngineContext, EngineResult } from "../types";
import { InvalidTextInput, runTextTransform } from "../shared/textTransform";

export interface IpOptions { address: string }
export const DEFAULT_IP_OPTIONS: IpOptions = { address: "" };

/** IANA special-purpose IPv4 blocks: [network, prefix length, description]. Most specific first. */
const V4_RANGES: ReadonlyArray<readonly [string, number, string]> = [
  ["255.255.255.255", 32, "Limited broadcast (this network only)"],
  ["0.0.0.0", 8, "\"This network\" (only valid as a source address)"],
  ["10.0.0.0", 8, "Private network (10.0.0.0/8)"],
  ["100.64.0.0", 10, "Shared address space for carrier-grade NAT (100.64.0.0/10)"],
  ["127.0.0.0", 8, "Loopback (this device, 127.0.0.0/8)"],
  ["169.254.0.0", 16, "Link-local (self-assigned when no DHCP server answers, 169.254.0.0/16)"],
  ["172.16.0.0", 12, "Private network (172.16.0.0/12)"],
  ["192.0.2.0", 24, "Documentation examples (TEST-NET-1, 192.0.2.0/24)"],
  ["192.0.0.0", 24, "IETF protocol assignments (192.0.0.0/24)"],
  ["192.88.99.0", 24, "Former 6to4 relay anycast (deprecated, 192.88.99.0/24)"],
  ["192.168.0.0", 16, "Private network (192.168.0.0/16)"],
  ["198.18.0.0", 15, "Benchmark testing (198.18.0.0/15)"],
  ["198.51.100.0", 24, "Documentation examples (TEST-NET-2, 198.51.100.0/24)"],
  ["203.0.113.0", 24, "Documentation examples (TEST-NET-3, 203.0.113.0/24)"],
  ["224.0.0.0", 4, "Multicast (224.0.0.0/4)"],
  ["240.0.0.0", 4, "Reserved for future use (240.0.0.0/4)"],
];
const V6_RANGES: ReadonlyArray<readonly [string, number, string]> = [
  ["::", 128, "Unspecified address"],
  ["::1", 128, "Loopback (this device)"],
  ["::ffff:0:0", 96, "IPv4-mapped address (::ffff:0:0/96)"],
  ["64:ff9b::", 96, "IPv4/IPv6 translation, NAT64 (64:ff9b::/96)"],
  ["100::", 64, "Discard-only block (100::/64)"],
  ["2001:db8::", 32, "Documentation examples (2001:db8::/32)"],
  ["2002::", 16, "6to4 (2002::/16)"],
  ["fc00::", 7, "Unique local address, the IPv6 private range (fc00::/7)"],
  ["fe80::", 10, "Link-local (fe80::/10)"],
  ["ff00::", 8, "Multicast (ff00::/8)"],
  ["2000::", 3, "Global unicast (public internet, 2000::/3)"],
];

export function parseIpv4(text: string): number {
  const parts = text.split(".");
  if (parts.length !== 4) throw new InvalidTextInput(`"${text}" is not an IPv4 address: it needs four numbers separated by dots, for example 192.168.1.10.`);
  let value = 0;
  for (const part of parts) {
    if (!/^\d{1,3}$/.test(part)) throw new InvalidTextInput(`"${part}" is not a number from 0 to 255.`);
    if (part.length > 1 && part[0] === "0") throw new InvalidTextInput(`"${part}" starts with a zero. Some programs read that as octal, so write it without the leading zero.`);
    const octet = Number(part);
    if (octet > 255) throw new InvalidTextInput(`${part} is too large: each part of an IPv4 address is 0 to 255.`);
    value = value * 256 + octet;
  }
  return value;
}
export const formatIpv4 = (value: number) => [24, 16, 8, 0].map((shift) => Math.floor(value / 2 ** shift) % 256).join(".");

export function parseIpv6(text: string): bigint {
  const bad = (reason: string) => new InvalidTextInput(`"${text}" is not an IPv6 address: ${reason}`);
  if (text.includes("%")) throw bad("remove the zone part after the % sign.");
  let body = text;
  if (text.includes(".")) {
    // A dotted IPv4 ending (::ffff:192.0.2.1) is the last 32 bits: rewrite it as two hex groups.
    const lastColon = text.lastIndexOf(":");
    if (lastColon < 0) throw bad("it has no colons.");
    const v4 = parseIpv4(text.slice(lastColon + 1));
    body = `${text.slice(0, lastColon + 1)}${Math.floor(v4 / 65536).toString(16)}:${(v4 % 65536).toString(16)}`;
  }
  const halves = body.split("::");
  if (halves.length > 2) throw bad("\"::\" may appear only once.");
  const groups = (part: string) => (part === "" ? [] : part.split(":").map((group) => {
    if (!/^[0-9a-f]{1,4}$/i.test(group)) throw bad(group === "" ? "a single colon is in the wrong place." : `"${group}" is not one to four hex digits.`);
    return parseInt(group, 16);
  }));
  const head = groups(halves[0]), rest = halves.length === 2 ? groups(halves[1]) : [];
  let all: number[];
  if (halves.length === 2) {
    const missing = 8 - head.length - rest.length;
    if (missing < 1) throw bad("it has too many groups for \"::\" to stand for anything.");
    all = [...head, ...new Array<number>(missing).fill(0), ...rest];
  } else {
    all = [...head, ...rest];
    if (all.length !== 8) throw bad(`it has ${all.length} groups and needs 8, or "::" to stand for the zero groups.`);
  }
  return all.reduce((sum, group) => (sum << 16n) | BigInt(group), 0n);
}
const v6Groups = (value: bigint) => Array.from({ length: 8 }, (_, index) => Number((value >> BigInt(16 * (7 - index))) & 0xffffn));
export const expandIpv6 = (value: bigint) => v6Groups(value).map((group) => group.toString(16).padStart(4, "0")).join(":");
/** RFC 5952: lower case, no leading zeros, the longest run of two or more zero groups (the first if tied) becomes "::". */
export function compressIpv6(value: bigint): string {
  const groups = v6Groups(value);
  let bestStart = -1, bestLength = 0;
  for (let index = 0; index < 8;) {
    if (groups[index] !== 0) { index += 1; continue; }
    let end = index; while (end < 8 && groups[end] === 0) end += 1;
    if (end - index > bestLength) { bestStart = index; bestLength = end - index; }
    index = end;
  }
  const hex = groups.map((group) => group.toString(16));
  if (bestLength < 2) return hex.join(":");
  return `${hex.slice(0, bestStart).join(":")}::${hex.slice(bestStart + bestLength).join(":")}`;
}

function readPrefix(text: string | undefined, max: number): number | null {
  if (text === undefined) return null;
  if (!/^\d{1,3}$/.test(text) || Number(text) > max) throw new InvalidTextInput(`"/${text}" is not a prefix length. Use a whole number from 0 to ${max}.`);
  return Number(text);
}
const count = (value: bigint | number) => BigInt(value).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",");

function inspectV4(text: string, prefix: number | null): string {
  const value = parseIpv4(text);
  const kind = V4_RANGES.find(([network, length]) => Math.floor(value / 2 ** (32 - length)) === Math.floor(parseIpv4(network) / 2 ** (32 - length)))?.[2] ?? "Public (globally routable)";
  const lines = [
    `IPv4 address: ${formatIpv4(value)}`,
    `Kind: ${kind}`,
    `Decimal: ${value}`,
    `Hex: 0x${value.toString(16).toUpperCase().padStart(8, "0")}`,
    `Binary: ${formatIpv4(value).split(".").map((octet) => Number(octet).toString(2).padStart(8, "0")).join(".")}`,
    `As IPv6 (IPv4-mapped): ::ffff:${formatIpv4(value)}`,
  ];
  if (prefix !== null) {
    const size = 2 ** (32 - prefix), network = Math.floor(value / size) * size, last = network + size - 1;
    lines.push("", `Network: ${formatIpv4(network)}/${prefix}`, `Subnet mask: ${formatIpv4(2 ** 32 - size)}`, `Addresses in the network: ${count(size)}`);
    if (prefix <= 30) lines.push(`Broadcast address: ${formatIpv4(last)}`, `Usable host range: ${formatIpv4(network + 1)} to ${formatIpv4(last - 1)} (${count(size - 2)} hosts)`);
    else if (prefix === 31) lines.push(`Range: ${formatIpv4(network)} to ${formatIpv4(last)} (a point-to-point link: both addresses are usable, there is no broadcast address)`);
    else lines.push("A /32 is a single address.");
  }
  return lines.join("\n");
}

function inspectV6(text: string, prefix: number | null): string {
  const value = parseIpv6(text);
  const within = (network: string, length: number) => length === 0 || (value >> BigInt(128 - length)) === (parseIpv6(network) >> BigInt(128 - length));
  const kind = V6_RANGES.find(([network, length]) => within(network, length))?.[2] ?? "Reserved or unassigned";
  const lines = [`IPv6 address: ${compressIpv6(value)}`, `Kind: ${kind}`, `Full form: ${expandIpv6(value)}`, `Shortest standard form: ${compressIpv6(value)}`];
  if (within("::ffff:0:0", 96)) lines.push(`IPv4 address inside: ${formatIpv4(Number(value & 0xffffffffn))}`);
  if (prefix !== null) {
    const hostBits = BigInt(128 - prefix), network = (value >> hostBits) << hostBits, last = network | ((1n << hostBits) - 1n);
    lines.push("", `Network: ${compressIpv6(network)}/${prefix}`, `First address: ${compressIpv6(network)}`, `Last address: ${compressIpv6(last)}`, `Addresses in the network: ${count(1n << hostBits)}`);
  }
  return lines.join("\n");
}

export function inspectIp(input: string): string {
  const text = input.trim();
  if (text === "") throw new InvalidTextInput("Type an IP address first, for example 192.168.1.10 or 2001:db8::1.");
  if (/\s/.test(text)) throw new InvalidTextInput("Type one address without spaces.");
  const slash = text.indexOf("/");
  const address = slash < 0 ? text : text.slice(0, slash), prefixText = slash < 0 ? undefined : text.slice(slash + 1);
  const report = address.includes(":") ? inspectV6(address, readPrefix(prefixText, 128)) : inspectV4(address, readPrefix(prefixText, 32));
  return `${report}\n\nThis reads the address itself. It does not look up who owns it or where it is, because nothing is sent from your device.`;
}

export function run(input: string, options: IpOptions, ctx: EngineContext): Promise<EngineResult<string>> {
  return runTextTransform(options?.address ?? input, inspectIp, ctx, { working: "Reading address", done: "Result ready", failed: "Address reading" });
}
