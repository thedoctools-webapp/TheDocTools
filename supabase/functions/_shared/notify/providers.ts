// Provider abstraction + failover for every notification channel.
// Credentials are ONLY read from edge function secrets, never from the DB.
import { classifyHttp, type FailureClass } from "./retry.ts";
import { safeFetch } from "../ssrf.ts";

export type Channel = "email" | "sms" | "push" | "inapp" | "slack" | "discord" | "webhook";

export interface ProviderRow {
  id: string;
  slug: string;
  channel: Channel;
  vendor: string;
  config: Record<string, unknown>;
  secret_env_key: string | null;
  priority: number;
  enabled: boolean;
  allowed_countries: string[] | null;
  health_state: string;
}

export interface SendInput {
  destination: string;
  subject: string | null;
  text: string | null;
  html: string | null;
  payload: Record<string, unknown>;
}

export interface SendOutput {
  ok: boolean;
  httpStatus?: number;
  providerMessageId?: string;
  response: Record<string, unknown>;
  failureClass?: FailureClass;
  error?: string;
}

function secret(row: ProviderRow): string | null {
  return row.secret_env_key ? Deno.env.get(row.secret_env_key) ?? null : null;
}

async function post(url: string, init: RequestInit): Promise<SendOutput> {
  // Slack, Discord and generic webhook addresses are saved by people, so every
  // send goes through the private-address guard.
  const res = await safeFetch(url, init, { timeoutMs: 15000 });
  const body = await res.text();
  let parsed: Record<string, unknown> = {};
  try {
    parsed = body ? (JSON.parse(body) as Record<string, unknown>) : {};
  } catch {
    parsed = { raw: body.slice(0, 500) };
  }
  if (!res.ok) {
    return {
      ok: false,
      httpStatus: res.status,
      response: parsed,
      failureClass: classifyHttp(res.status, body),
      error: `[${res.status}] ${body.slice(0, 300)}`,
    };
  }
  const id = (parsed.id ?? parsed.sid ?? parsed.message_id ?? null) as string | null;
  return { ok: true, httpStatus: res.status, providerMessageId: id ?? undefined, response: parsed };
}

/** Send through one provider. Returns a classified result; never throws for provider errors. */
export async function sendViaProvider(provider: ProviderRow, input: SendInput): Promise<SendOutput> {
  try {
    const key = secret(provider);
    switch (provider.vendor) {
      case "resend": {
        if (!key) return { ok: false, response: {}, failureClass: "provider", error: "missing provider secret" };
        const from = String(provider.config.from ?? "DocTools <onboarding@resend.dev>");
        return await post("https://api.resend.com/emails", {
          method: "POST",
          headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
          body: JSON.stringify({
            from,
            to: [input.destination],
            subject: input.subject ?? "(no subject)",
            html: input.html ?? undefined,
            text: input.text ?? undefined,
          }),
        });
      }
      case "twilio": {
        const gatewayKey = Deno.env.get("LOVABLE_API_KEY");
        const conn = Deno.env.get("TWILIO_API_KEY");
        if (!gatewayKey || !conn) {
          return { ok: false, response: {}, failureClass: "provider", error: "twilio connection not configured" };
        }
        return await post("https://connector-gateway.lovable.dev/twilio/Messages.json", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${gatewayKey}`,
            "X-Connection-Api-Key": conn,
            "Content-Type": "application/x-www-form-urlencoded",
          },
          body: new URLSearchParams({
            To: input.destination,
            From: String(provider.config.from ?? ""),
            Body: (input.text ?? input.subject ?? "").slice(0, 1600),
          }),
        });
      }
      case "slack_webhook": {
        const url = key ?? String(provider.config.webhook_url ?? "");
        if (!url) return { ok: false, response: {}, failureClass: "provider", error: "missing slack webhook" };
        return await post(url, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text: input.text ?? input.subject ?? "", ...input.payload }),
        });
      }
      case "discord_webhook": {
        const url = key ?? String(provider.config.webhook_url ?? "");
        if (!url) return { ok: false, response: {}, failureClass: "provider", error: "missing discord webhook" };
        return await post(url, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ content: (input.text ?? input.subject ?? "").slice(0, 1900) }),
        });
      }
      case "webpush": {
        // Delegated to the push-send function which holds VAPID keys.
        const base = Deno.env.get("SUPABASE_URL");
        if (!base) return { ok: false, response: {}, failureClass: "provider", error: "missing SUPABASE_URL" };
        return await post(`${base}/functions/v1/notify-push`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")}`,
          },
          body: JSON.stringify({ token: input.destination, title: input.subject, body: input.text }),
        });
      }
      case "outbound_webhook": {
        return await post(input.destination, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(input.payload),
        });
      }
      default:
        return { ok: false, response: {}, failureClass: "validation", error: `unknown vendor ${provider.vendor}` };
    }
  } catch (e) {
    return {
      ok: false,
      response: {},
      failureClass: "temporary",
      error: e instanceof Error ? e.message : "provider call failed",
    };
  }
}

/** Ordered candidate list: enabled, healthy first, then by priority. */
export function orderProviders(rows: ProviderRow[], channel: Channel): ProviderRow[] {
  return rows
    .filter((p) => p.enabled && p.channel === channel)
    .sort((a, b) => {
      const ah = a.health_state === "healthy" ? 0 : 1;
      const bh = b.health_state === "healthy" ? 0 : 1;
      return ah - bh || a.priority - b.priority;
    });
}
