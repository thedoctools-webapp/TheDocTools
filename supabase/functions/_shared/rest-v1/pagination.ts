// Wave 3 | Cursor pagination + field-selection helpers for rest-v1.
//
// Offset pagination doesn't scale past ~10k rows (Postgres has to skip
// every row). Every list endpoint should accept:
//   ?limit=<1..100>       page size
//   ?cursor=<opaque>      opaque, base64-encoded position from prior page
//   ?fields=a,b,c         optional projection; enforced against an allow-list
//
// Cursors are opaque to clients (base64 JSON) so we can evolve the shape
// without breaking API consumers.

import { ServiceException } from "../service.ts";

export type Cursor = { k: string; v: string | number };

const b64encode = (s: string) => btoa(unescape(encodeURIComponent(s)));
const b64decode = (s: string) => decodeURIComponent(escape(atob(s)));

export function encodeCursor(c: Cursor): string {
  return b64encode(JSON.stringify(c));
}

export function decodeCursor(raw: string | null): Cursor | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(b64decode(raw));
    if (typeof parsed !== "object" || parsed === null) return null;
    if (typeof parsed.k !== "string") return null;
    return parsed as Cursor;
  } catch {
    throw new ServiceException({ code: "bad_request", message: "Invalid cursor" });
  }
}

export function parsePagination(url: URL, defaults: { limit?: number; max?: number } = {}) {
  const limitRaw = url.searchParams.get("limit");
  const limit = Math.min(
    Math.max(1, Number.parseInt(limitRaw ?? String(defaults.limit ?? 25), 10) || (defaults.limit ?? 25)),
    defaults.max ?? 100,
  );
  const cursor = decodeCursor(url.searchParams.get("cursor"));
  return { limit, cursor };
}

/**
 * Parse `?fields=a,b,c` and intersect with an allow-list. Returns undefined
 * when the caller did not ask for a projection (use the endpoint default).
 */
export function parseFields(url: URL, allowed: readonly string[]): string[] | undefined {
  const raw = url.searchParams.get("fields");
  if (!raw) return undefined;
  const requested = raw.split(",").map((s) => s.trim()).filter(Boolean);
  const allowSet = new Set(allowed);
  const bad = requested.filter((f) => !allowSet.has(f));
  if (bad.length) {
    throw new ServiceException({
      code: "bad_request",
      message: `Unknown fields: ${bad.join(", ")}`,
    });
  }
  return requested;
}
