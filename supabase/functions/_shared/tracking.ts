// Enterprise Event Tracking Platform | server-side / edge SDK.
// Use from edge functions and backend services so system, billing, AI, tool,
// file and API events flow through the same validated gateway as browser events.
//
//   import { trackServerEvent } from "../_shared/tracking.ts";
//   await trackServerEvent({ name: "tool.run_succeeded", properties: { tool_slug } });

export interface ServerEventInput {
  name: string;
  properties?: Record<string, unknown>;
  context?: Record<string, unknown>;
  tenant_id?: string | null;
  org_id?: string | null;
  session_id?: string | null;
  request_id?: string | null;
  trace_id?: string | null;
  anonymous_id?: string | null;
  source?: string;
  event_id?: string;
  occurred_at?: string;
  /** Forward the caller's Authorization header to attribute the event to a user. */
  authorization?: string | null;
}

const SDK_VERSION = "1.0.0";

function endpoint(): string {
  return `${Deno.env.get("SUPABASE_URL")}/functions/v1/track-ingest`;
}

/** Emit one or more events. Never throws | measurement must not break a request. */
export async function trackServerEvents(events: ServerEventInput[]): Promise<void> {
  if (events.length === 0) return;
  const anon = Deno.env.get("SUPABASE_ANON_KEY")!;
  const authorization = events.find((e) => e.authorization)?.authorization ?? null;
  const payload = {
    events: events.map((e) => ({
      event_id: e.event_id ?? crypto.randomUUID(),
      name: e.name,
      properties: e.properties ?? {},
      context: e.context ?? {},
      tenant_id: e.tenant_id ?? null,
      org_id: e.org_id ?? null,
      session_id: e.session_id ?? null,
      request_id: e.request_id ?? null,
      trace_id: e.trace_id ?? null,
      anonymous_id: e.anonymous_id ?? null,
      source: e.source ?? "server",
      platform: "edge",
      sdk_version: SDK_VERSION,
      occurred_at: e.occurred_at ?? new Date().toISOString(),
    })),
  };
  try {
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      apikey: anon,
      "X-Idempotency-Key": payload.events[0].event_id,
    };
    if (authorization) headers.Authorization = authorization;
    await fetch(endpoint(), { method: "POST", headers, body: JSON.stringify(payload) });
  } catch {
    // swallow
  }
}

export async function trackServerEvent(event: ServerEventInput): Promise<void> {
  await trackServerEvents([event]);
}
