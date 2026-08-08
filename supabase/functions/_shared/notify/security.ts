// Destination hashing + masking so PII never lands in delivery rows or logs.
export async function hashDestination(channel: string, destination: string): Promise<string> {
  const salt = Deno.env.get("NOTIF_DESTINATION_SALT") ?? "doctools-notify";
  const data = new TextEncoder().encode(`${salt}:${channel}:${destination.trim().toLowerCase()}`);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export function maskDestination(destination: string): string {
  if (destination.includes("@")) {
    const [user, domain] = destination.split("@");
    return `${user.slice(0, 2)}***@${domain}`;
  }
  if (destination.length > 6) return `${destination.slice(0, 3)}***${destination.slice(-2)}`;
  return "***";
}

const SECRET_HINT = /(api[_-]?key|token|secret|password|authorization|bearer|webhook_url)/i;

/** Strip credentials from anything we persist or log. */
export function redact<T>(value: T): T {
  if (Array.isArray(value)) return value.map((v) => redact(v)) as unknown as T;
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      out[k] = SECRET_HINT.test(k) ? "[redacted]" : redact(v);
    }
    return out as unknown as T;
  }
  if (typeof value === "string" && /^(Bearer\s+|sk_|re_|lovc_|xoxb-)/.test(value)) {
    return "[redacted]" as unknown as T;
  }
  return value;
}
