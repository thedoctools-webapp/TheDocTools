const ALLOWED_EVENTS = new Set([
  "page_view",
  "experiment_exposure",
  "experiment_conversion",
]);
const ALLOWED_UTM_KEYS = new Set([
  "utm_source",
  "utm_medium",
  "utm_campaign",
  "utm_content",
  "utm_term",
]);
const ALLOWED_DEVICES = new Set(["mobile", "tablet", "desktop", "unknown"]);

export type LegacyAnalyticsRow = {
  user_id: string | null;
  session_id: string | null;
  tenant_id: null;
  event_name: string;
  path: string | null;
  referrer: string | null;
  properties: Record<string, unknown>;
  device: string | null;
  country: null;
  utm: Record<string, string>;
  ts: string;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function safePath(value: unknown): string | null {
  if (typeof value !== "string" || value.length > 1024) return null;
  try {
    return new URL(value, "https://local.invalid").pathname.slice(0, 512);
  } catch {
    return null;
  }
}

function safeReferrer(value: unknown): string | null {
  if (typeof value !== "string" || value.length > 2048) return null;
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" && url.protocol !== "http:") return null;
    return `${url.origin}${url.pathname}`.slice(0, 512);
  } catch {
    return null;
  }
}

function safeUtm(value: unknown): Record<string, string> {
  if (!isRecord(value)) return {};
  const result: Record<string, string> = {};
  for (const [key, item] of Object.entries(value)) {
    if (ALLOWED_UTM_KEYS.has(key) && typeof item === "string") {
      result[key] = item.slice(0, 128);
    }
  }
  return result;
}

export function normalizeLegacyAnalyticsEvent(
  input: unknown,
  userId: string | null,
  now = new Date(),
): LegacyAnalyticsRow | null {
  if (!isRecord(input) || typeof input.event_name !== "string" || !ALLOWED_EVENTS.has(input.event_name)) {
    return null;
  }

  const properties = isRecord(input.properties) ? input.properties : {};
  try {
    if (JSON.stringify(properties).length > 4096) return null;
  } catch {
    return null;
  }

  const sessionId = typeof input.session_id === "string" && /^[A-Za-z0-9._:-]{1,128}$/.test(input.session_id)
    ? input.session_id
    : null;
  const device = typeof input.device === "string" && ALLOWED_DEVICES.has(input.device)
    ? input.device
    : null;

  return {
    user_id: userId,
    session_id: sessionId,
    tenant_id: null,
    event_name: input.event_name,
    path: safePath(input.path),
    referrer: safeReferrer(input.referrer),
    properties,
    device,
    country: null,
    utm: safeUtm(input.utm),
    ts: now.toISOString(),
  };
}