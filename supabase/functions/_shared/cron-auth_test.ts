import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { authenticateCronRequest } from "./cron-auth.ts";

Deno.test("managed cron auth accepts only the configured bearer secret", () => {
  const previousSecret = Deno.env.get("LOVABLE_CRON_SECRET");
  const previousPreviousSecret = Deno.env.get("LOVABLE_CRON_SECRET_PREVIOUS");
  Deno.env.set("LOVABLE_CRON_SECRET", "test-cron-secret");
  Deno.env.delete("LOVABLE_CRON_SECRET_PREVIOUS");
  try {
    assertEquals(authenticateCronRequest(new Request("https://example.test/job"))?.status, 401);
    assertEquals(authenticateCronRequest(new Request("https://example.test/job", {
      headers: { authorization: "Bearer wrong-secret" },
    }))?.status, 401);
    assertEquals(authenticateCronRequest(new Request("https://example.test/job", {
      headers: { authorization: "Bearer test-cron-secret" },
    })), null);
  } finally {
    if (previousSecret === undefined) Deno.env.delete("LOVABLE_CRON_SECRET");
    else Deno.env.set("LOVABLE_CRON_SECRET", previousSecret);
    if (previousPreviousSecret === undefined) Deno.env.delete("LOVABLE_CRON_SECRET_PREVIOUS");
    else Deno.env.set("LOVABLE_CRON_SECRET_PREVIOUS", previousPreviousSecret);
  }
});