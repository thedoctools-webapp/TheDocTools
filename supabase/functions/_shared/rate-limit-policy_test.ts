import { rateLimitAllows } from "./rate-limit-policy.ts";

Deno.test("rate limits deny requests when the database check fails", () => {
  if (rateLimitAllows(null, true)) throw new Error("database failures must not bypass limits");
});

Deno.test("rate limits reject an exceeded request", () => {
  if (rateLimitAllows(false, false)) throw new Error("exceeded requests must be denied");
});

Deno.test("rate limits allow an explicitly permitted request", () => {
  if (!rateLimitAllows(true, false)) throw new Error("permitted requests should continue");
});