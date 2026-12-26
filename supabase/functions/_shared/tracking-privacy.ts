/** Product measurement never carries document text, names, free-form errors or full URLs. */
const CODES = new Set(["invalid_input", "unsupported_format", "cancelled", "processing_failed", "network_error", "unknown"]);
const NUMBER_KEYS = new Set(["duration_ms", "file_count", "result_count", "tokens", "amount"]);
const ID_KEYS = new Set(["tool_slug", "plan_key", "experiment_key", "variant", "goal_key", "currency", "model"]);

export function safeTrackingPath(value: string): string {
  let path = value.split(/[?#]/)[0];
  if (!path.startsWith("/") || path.startsWith("//") || /[.@\\\s]/.test(path) || path.length > 200) return "/unknown";
  if (/^\/(share|s|u|invite|oauth|auth|reset-password|settings|dashboard|admin)(\/|$)/.test(path)) return `/${path.split("/")[1]}`;
  return path.replace(/[0-9a-f]{8}-[0-9a-f-]{27,}/gi, ":id");
}
export function safeTrackingProperties(name: string, input: Record<string, unknown>, trustedPath: string): Record<string, unknown> {
  const out: Record<string, unknown> = { path: safeTrackingPath(trustedPath) };
  for (const [key, value] of Object.entries(input)) {
    if (NUMBER_KEYS.has(key) && typeof value === "number" && Number.isFinite(value) && value >= 0) out[key] = value;
    if (ID_KEYS.has(key) && typeof value === "string" && /^[a-zA-Z0-9_-]{1,80}$/.test(value)) out[key] = value;
    if (key === "error_code") out.error_code = typeof value === "string" && CODES.has(value) ? value : "unknown";
    if (key === "outcome" && ["success", "error", "cancelled"].includes(String(value))) out.outcome = value;
  }
  // search.performed currently requires query in its registered schema. Keep
  // the event compatible without collecting what the visitor typed.
  if (name === "search.performed") out.query = "[not collected]";
  if (typeof input.referrer === "string" && input.referrer) {
    try {
      const host = new URL(input.referrer).hostname.toLowerCase();
      out.referrer = /(^|\.)(google\.[a-z.]+|bing\.com|duckduckgo\.com)$/.test(host) ? "search"
        : /(^|\.)(facebook\.com|instagram\.com|linkedin\.com|x\.com|twitter\.com)$/.test(host) ? "social" : "other";
    } catch { /* no raw referrer */ }
  }
  return out;
}