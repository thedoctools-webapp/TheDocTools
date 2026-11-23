import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { canIngestSecurityEvents, severityForSecurityEvent } from "./security-event-policy.ts";

Deno.test("anonymous callers cannot write security events", () => {
  assertEquals(canIngestSecurityEvents(null), false);
  assertEquals(canIngestSecurityEvents("user-a"), true);
});

Deno.test("non-admin event submissions cannot claim high or critical severity", () => {
  assertEquals(severityForSecurityEvent("critical", false), "info");
  assertEquals(severityForSecurityEvent("high", false), "info");
  assertEquals(severityForSecurityEvent("medium", false), "info");
  assertEquals(severityForSecurityEvent("critical", true), "critical");
  assertEquals(severityForSecurityEvent("invalid", true), "info");
});