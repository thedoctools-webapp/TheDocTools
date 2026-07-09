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

function isBlockedIPv6(ip: string): boolean {
  const lower = ip.toLowerCase();
  return (
    lower === "::" ||
    lower === "::1" ||
    lower.startsWith("fc") ||
    lower.startsWith("fd") ||
    lower.startsWith("fe80") ||
    lower.startsWith("ff") ||
    lower.startsWith("::ffff:")
  );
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

export async function safeFetch(
  raw: string,
  init: RequestInit = {},
  opts: { timeoutMs?: number; maxBytes?: number; allowHosts?: string[] } = {},
): Promise<Response> {
  const url = assertPublicUrl(raw);
  if (opts.allowHosts && !opts.allowHosts.includes(url.hostname)) {
    throw new Error(`ssrf_host_not_allowed:${url.hostname}`);
  }
  const ctrl = new AbortController();
  const timeout = setTimeout(() => ctrl.abort(), opts.timeoutMs ?? 8000);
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
