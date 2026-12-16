// P8 | SSRF-safe fetch wrapper. Every edge function that fetches a
// user-influenced URL MUST route through `safeFetch` so we cannot be
// tricked into hitting cloud metadata (169.254.169.254), loopback,
// or RFC1918/link-local ranges.

const BLOCKED_HOSTS = new Set([
  "localhost",
  "0.0.0.0",
  "metadata.google.internal",
  "metadata.goog",
]);

function ipToLong(ip: string): number | null {
  const parts = ip.split(".").map(Number);
  if (parts.length !== 4 || parts.some((p) => !Number.isInteger(p) || p < 0 || p > 255)) return null;
  return ((parts[0] << 24) | (parts[1] << 16) | (parts[2] << 8) | parts[3]) >>> 0;
}

function inRange(ipLong: number, cidr: string): boolean {
  const [addr, bits] = cidr.split("/");
  const base = ipToLong(addr);
  if (base === null) return false;
  const mask = bits === "0" ? 0 : (~0 << (32 - Number(bits))) >>> 0;
  return (ipLong & mask) === (base & mask);
}

const BLOCKED_CIDRS_V4 = [
  "0.0.0.0/8",
  "10.0.0.0/8",
  "100.64.0.0/10",
  "127.0.0.0/8",
  "169.254.0.0/16",
  "172.16.0.0/12",
  "192.0.0.0/24",
  "192.168.0.0/16",
  "198.18.0.0/15",
  "224.0.0.0/4",
  "240.0.0.0/4",
];

function isBlockedIPv4(ip: string): boolean {
  const n = ipToLong(ip);
  if (n === null) return false;
  return BLOCKED_CIDRS_V4.some((c) => inRange(n, c));
}

/** Expands an IPv6 host into its eight 16-bit groups; null when it cannot be read. */
export function ipv6Groups(ip: string): number[] | null {
  let text = ip.toLowerCase();
  const zone = text.indexOf("%");
  if (zone >= 0) text = text.slice(0, zone);
  if (text.includes(".")) {
    // A dotted IPv4 ending (::ffff:127.0.0.1) is the last 32 bits.
    const lastColon = text.lastIndexOf(":");
    const tail = lastColon < 0 ? null : ipToLong(text.slice(lastColon + 1));
    if (tail === null) return null;
    text = `${text.slice(0, lastColon + 1)}${(tail >>> 16).toString(16)}:${(tail & 0xffff).toString(16)}`;
  }
  const halves = text.split("::");
  if (halves.length > 2) return null;
  const read = (part: string) => (part === "" ? [] : part.split(":").map((g) => (/^[0-9a-f]{1,4}$/.test(g) ? parseInt(g, 16) : NaN)));
  const head = read(halves[0]);
  const tail = halves.length === 2 ? read(halves[1]) : [];
  if ([...head, ...tail].some(Number.isNaN)) return null;
  const missing = 8 - head.length - tail.length;
  if (halves.length === 2 ? missing < 1 : missing !== 0) return null;
  return [...head, ...new Array<number>(Math.max(missing, 0)).fill(0), ...tail];
}

const embeddedV4 = (hi: number, lo: number) => `${hi >> 8}.${hi & 255}.${lo >> 8}.${lo & 255}`;

/** Ranges are matched on the address bits, not on how the text starts, so no spelling of a private address slips through. */
export function isBlockedIPv6(ip: string): boolean {
  const g = ipv6Groups(ip);
  if (!g) return true; // unreadable: refuse rather than guess
  // ::, ::1, IPv4-compatible (::a.b.c.d) and IPv4-mapped (::ffff:a.b.c.d)
  if (g.slice(0, 5).every((x) => x === 0) && (g[5] === 0 || g[5] === 0xffff)) return true;
  // NAT64 (64:ff9b::/96) and 6to4 (2002::/16) carry an IPv4 address: judge that address.
  if (g[0] === 0x64 && g[1] === 0xff9b && g.slice(2, 6).every((x) => x === 0)) return isBlockedIPv4(embeddedV4(g[6], g[7]));
  if (g[0] === 0x64 && g[1] === 0xff9b && g[2] === 1) return true; // local-use NAT64 (64:ff9b:1::/48)
  if (g[0] === 0x2002) return isBlockedIPv4(embeddedV4(g[1], g[2]));
  if (g[0] === 0x2001 && g[1] === 0) return true; // Teredo tunnelling (2001::/32)
  if ((g[0] & 0xfe00) === 0xfc00) return true; // unique local (fc00::/7)
  if ((g[0] & 0xffc0) === 0xfe80) return true; // link-local (fe80::/10, which runs to febf)
  if ((g[0] & 0xffc0) === 0xfec0) return true; // old site-local (fec0::/10)
  if ((g[0] & 0xff00) === 0xff00) return true; // multicast (ff00::/8)
  return false;
}

export function assertPublicUrl(raw: string): URL {
  const url = new URL(raw);
  if (!(url.protocol === "https:" || url.protocol === "http:")) {
    throw new Error(`ssrf_blocked_scheme:${url.protocol}`);
  }
  const host = url.hostname.toLowerCase();
  if (BLOCKED_HOSTS.has(host)) throw new Error(`ssrf_blocked_host:${host}`);
  if (host.endsWith(".internal") || host.endsWith(".local")) {
    throw new Error(`ssrf_blocked_tld:${host}`);
  }
  const v4 = host.match(/^\d+\.\d+\.\d+\.\d+$/);
  if (v4 && isBlockedIPv4(host)) throw new Error(`ssrf_blocked_ipv4:${host}`);
  const stripped = host.startsWith("[") && host.endsWith("]") ? host.slice(1, -1) : host;
  if (stripped.includes(":") && isBlockedIPv6(stripped)) {
    throw new Error(`ssrf_blocked_ipv6:${stripped}`);
  }
  return url;
}

type Resolver = (host: string, type: "A" | "AAAA") => Promise<string[]>;

const systemResolver: Resolver = (host, type) => Deno.resolveDns(host, type);

/**
 * A public-looking name can be pointed at a private address. Looks the name up
 * and reports the first private address it resolves to, or null. A name that
 * cannot be looked up is left to the request itself, which then fails.
 */
export async function privateAddressBehind(
  host: string,
  resolve: Resolver = systemResolver,
  waitMs = 2000,
): Promise<string | null> {
  const bare = host.startsWith("[") && host.endsWith("]") ? host.slice(1, -1) : host;
  if (/^\d+\.\d+\.\d+\.\d+$/.test(bare) || bare.includes(":")) return null; // literal: already judged
  const lookup = async (type: "A" | "AAAA") => {
    try { return await resolve(bare, type); } catch { return [] as string[]; }
  };
  const all = Promise.all([lookup("A"), lookup("AAAA")]).then(([a, b]) => [...a, ...b]);
  let timer: ReturnType<typeof setTimeout> | undefined;
  const addresses = await Promise.race([
    all,
    new Promise<string[]>((done) => { timer = setTimeout(() => done([]), waitMs); }),
  ]);
  clearTimeout(timer);
  for (const address of addresses) {
    if (address.includes(":") ? isBlockedIPv6(address) : isBlockedIPv4(address)) return address;
  }
  return null;
}

/** Reads a response as text and stops at `maxBytes`, whatever length the server declared. */
export async function readTextCapped(res: Response, maxBytes: number): Promise<string> {
  if (!res.body) return "";
  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  while (total < maxBytes) {
    const { value, done } = await reader.read();
    if (done || !value) break;
    const room = maxBytes - total;
    chunks.push(value.length > room ? value.slice(0, room) : value);
    total += Math.min(value.length, room);
  }
  await reader.cancel().catch(() => {});
  const joined = new Uint8Array(total);
  let at = 0;
  for (const chunk of chunks) { joined.set(chunk, at); at += chunk.length; }
  return new TextDecoder().decode(joined);
}

export async function safeFetch(
  raw: string,
  init: RequestInit = {},
  opts: { timeoutMs?: number; maxBytes?: number; allowHosts?: string[] } = {},
): Promise<Response> {
  const url = assertPublicUrl(raw);
  if (opts.allowHosts && !opts.allowHosts.includes(url.hostname)) {
    throw new Error(`ssrf_host_not_allowed:${url.hostname}`);
  }
  const resolvedPrivate = await privateAddressBehind(url.hostname);
  if (resolvedPrivate) throw new Error(`ssrf_blocked_resolved_address:${url.hostname}`);
  const ctrl = new AbortController();
  const timeout = setTimeout(() => ctrl.abort(), opts.timeoutMs ?? 8000);
  // A caller's own time limit still applies.
  const callerSignal = init.signal;
  if (callerSignal?.aborted) ctrl.abort();
  else callerSignal?.addEventListener("abort", () => ctrl.abort(), { once: true });
  try {
    const res = await fetch(url, {
      ...init,
      redirect: "manual", // block redirects so an attacker cannot bounce through us to a blocked host
      signal: ctrl.signal,
    });
    if (res.status >= 300 && res.status < 400) {
      throw new Error(`ssrf_blocked_redirect:${res.status}`);
    }
    const len = Number(res.headers.get("content-length") ?? "0");
    if (opts.maxBytes && len > opts.maxBytes) {
      throw new Error(`ssrf_response_too_large:${len}`);
    }
    return res;
  } finally {
    clearTimeout(timeout);
  }
}
