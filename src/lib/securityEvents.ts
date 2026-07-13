// Small client helper for reporting security events to the auth-event edge function.
// The edge function writes audit_logs + fans out to org webhooks via outbox_events.
import { supabase } from "@/integrations/supabase/client";

export type SecurityTopic =
  | "login.succeeded"
  | "login.failed"
  | "password.changed"
  | "mfa.enabled"
  | "mfa.disabled"
  | "refresh.reuse_detected"
  | "device.new"
  | "device.blocked"
  | "suspicious.activity";

export async function reportSecurityEvent(
  event: SecurityTopic,
  meta: Record<string, unknown> = {},
): Promise<void> {
  try {
    await supabase.functions.invoke("auth-event", { body: { event, meta } });
  } catch (err) {
    // Never let telemetry break user flows.
    console.warn("security_event_report_failed", err);
  }
}
