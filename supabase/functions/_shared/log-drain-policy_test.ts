import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { canTriageLogs, trustedLogLevel } from "./log-drain-policy.ts";

Deno.test("only managed jobs and platform admins can update incident triage", () => {
  assertEquals(canTriageLogs(false, false), false);
  assertEquals(canTriageLogs(false, true), true);
  assertEquals(canTriageLogs(true, false), true);
});

Deno.test("untrusted log submissions cannot claim elevated severity", () => {
  assertEquals(trustedLogLevel("critical", false), "info");
  assertEquals(trustedLogLevel("error", false), "info");
  assertEquals(trustedLogLevel("critical", true), "critical");
  assertEquals(trustedLogLevel("unknown", true), "info");
});