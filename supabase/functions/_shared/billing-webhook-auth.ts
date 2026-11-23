export type BillingWebhookAuthResult = "ok" | "missing_secret" | "invalid_secret";

export function checkBillingWebhookSecret(
  expected: string | undefined,
  provided: string | null,
): BillingWebhookAuthResult {
  if (!expected?.trim()) return "missing_secret";
  if (!provided || provided !== expected) return "invalid_secret";
  return "ok";
}