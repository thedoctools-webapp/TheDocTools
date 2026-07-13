// Phase 6 | outbox-pump contract tests.
// These exercise the HTTP surface of the pump (auth gate) using an
// in-process fetch handler. No network, no Supabase calls: we stub env
// vars before importing the handler so admin client instantiation succeeds.
import "https://deno.land/std@0.224.0/dotenv/load.ts";

Deno.env.set("SUPABASE_URL", "http://localhost");
Deno.env.set("SUPABASE_SERVICE_ROLE_KEY", "test-service-role");
Deno.env.set("PUMP_INVOKE_SECRET", "test-pump-secret");

import { assert, assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";

// Capture the handler passed to Deno.serve so we can invoke it directly.
let handler: ((req: Request) => Response | Promise<Response>) | null = null;
const origServe = Deno.serve;
// deno-lint-ignore no-explicit-any
(Deno as any).serve = (h: any) => {
  handler = h;
  return { finished: Promise.resolve(), shutdown: () => {} } as unknown as ReturnType<typeof origServe>;
};
await import("./index.ts");
// deno-lint-ignore no-explicit-any
(Deno as any).serve = origServe;

if (!handler) throw new Error("outbox-pump did not register a handler");

const call = (init?: RequestInit) => handler!(new Request("http://localhost/outbox-pump", init));

Deno.test("outbox-pump rejects unauthenticated caller with problem+json", async () => {
  const res = await call({ method: "POST" });
  assertEquals(res.status, 401);
  assertEquals(res.headers.get("content-type"), "application/problem+json");
  const body = await res.json();
  assertEquals(body.status, 401);
  assert(body.type.endsWith("/unauthorized"));
});

Deno.test("outbox-pump rejects wrong bearer token", async () => {
  const res = await call({ method: "POST", headers: { authorization: "Bearer nope" } });
  assertEquals(res.status, 401);
  await res.text();
});

Deno.test("outbox-pump answers OPTIONS preflight without auth", async () => {
  const res = await call({ method: "OPTIONS" });
  // CORS preflight must succeed without auth.
  assert(res.status < 400);
  await res.text();
});
