import { recordedAddress } from "./rate-limit-policy.ts";
// Shared helper: write an audit_logs row for OAuth-related actions.
// Uses the service-role client passed in. Never throws.
export async function logOAuthEvent(
  admin: { from: (t: string) => { insert: (row: unknown) => Promise<unknown> } },
  input: {
    actor_id: string | null;
    action: string;
    entity_type: string;
    entity_id: string | null;
    diff?: Record<string, unknown>;
    ip?: string | null;
    ua?: string | null;
  },
) {
  try {
    await admin.from("audit_logs").insert({
      actor_id: input.actor_id,
      action: input.action,
      entity_type: input.entity_type,
      entity_id: input.entity_id,
      diff: input.diff ?? {},
      ip_address: input.ip ?? null,
      user_agent: input.ua ?? null,
    });
  } catch (_) {
    // Never let audit failures break the flow.
  }
}

export function reqMeta(req: Request) {
  return {
    ip: recordedAddress(req.headers),
    ua: req.headers.get("user-agent"),
  };
}
