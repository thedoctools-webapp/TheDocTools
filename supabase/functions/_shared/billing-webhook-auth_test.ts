import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { checkBillingWebhookSecret } from "./billing-webhook-auth.ts";

Deno.test("billing webhooks fail closed when the signing secret is missing", () => {
  assertEquals(checkBillingWebhookSecret(undefined, "anything"), "missing_secret");
  assertEquals(checkBillingWebhookSecret("   ", "anything"), "missing_secret");
});

Deno.test("billing webhooks accept only the configured secret", () => {
  assertEquals(checkBillingWebhookSecret("expected", null), "invalid_secret");
  assertEquals(checkBillingWebhookSecret("expected", "wrong"), "invalid_secret");
  assertEquals(checkBillingWebhookSecret("expected", "expected"), "ok");
});