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

import { visitorAddress, visitorBucket } from "./rate-limit-policy.ts";

Deno.test("a visitor cannot pick their own counter with a typed forwarded address", () => {
  const spoofed = new Headers({ "x-forwarded-for": "1.2.3.4, 203.0.113.9" });
  if (visitorAddress(spoofed) !== "203.0.113.9") throw new Error("the platform-written entry must win");
  const direct = new Headers({ "cf-connecting-ip": "203.0.113.9", "x-forwarded-for": "1.2.3.4" });
  if (visitorAddress(direct) !== "203.0.113.9") throw new Error("the platform header must win");
});

Deno.test("an unverified sign-in token does not change the visitor counter", () => {
  const plain = new Headers({ "x-forwarded-for": "203.0.113.9" });
  const withToken = new Headers({ "x-forwarded-for": "203.0.113.9", authorization: "Bearer a.eyJzdWIiOiJ4In0.c" });
  if (visitorBucket("track-ingest", plain) !== visitorBucket("track-ingest", withToken)) {
    throw new Error("the counter must depend on the address only");
  }
});

Deno.test("requests with no address share one counter instead of going uncounted", () => {
  if (visitorBucket("track-ingest", new Headers()) !== "track-ingest:visitor:unknown") {
    throw new Error("missing address must still be counted");
  }
});

Deno.test("a log record uses the platform-written address, never a typed one", async () => {
  const { recordedAddress } = await import("./rate-limit-policy.ts");
  const typed = new Headers({ "x-forwarded-for": "1.2.3.4, 203.0.113.9" });
  if (recordedAddress(typed) !== "203.0.113.9") throw new Error("a typed entry must not be recorded");
  const direct = new Headers({ "x-forwarded-for": "1.2.3.4", "cf-connecting-ip": "198.51.100.7" });
  if (recordedAddress(direct) !== "198.51.100.7") throw new Error("the platform header must win");
  if (recordedAddress(new Headers()) !== null) throw new Error("no address means null, not a made-up value");
});
