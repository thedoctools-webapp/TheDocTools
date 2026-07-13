// Volume 6 | rest-v1 contract tests.
// Pure Deno unit tests for pagination + OpenAPI descriptor. No network.
import "https://deno.land/std@0.224.0/dotenv/load.ts";
// Stub service-role creds BEFORE importing anything that transitively pulls
// in _shared/service.ts (which instantiates a Supabase admin client at
// module init and throws when the key is missing).
if (!Deno.env.get("SUPABASE_URL")) Deno.env.set("SUPABASE_URL", "http://localhost");
if (!Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")) Deno.env.set("SUPABASE_SERVICE_ROLE_KEY", "test-key");

import { assert, assertEquals, assertThrows } from "https://deno.land/std@0.224.0/assert/mod.ts";

const { encodeCursor, decodeCursor, parsePagination, parseFields } = await import(
  "../_shared/rest-v1/pagination.ts"
);
const { openApiDoc, API_VERSION } = await import("../_shared/rest-v1/openapi.ts");

Deno.test("cursor roundtrip preserves payload", () => {
  const c = { k: "created_at", v: "2026-01-01T00:00:00Z" };
  assertEquals(decodeCursor(encodeCursor(c)), c);
});

Deno.test("decodeCursor returns null when absent", () => {
  assertEquals(decodeCursor(null), null);
});

Deno.test("decodeCursor throws bad_request on garbage", () => {
  assertThrows(() => decodeCursor("!!!not-base64!!!"));
});

Deno.test("parsePagination clamps limit into [1,100]", () => {
  assertEquals(parsePagination(new URL("https://x/?limit=9999")).limit, 100);
  assertEquals(parsePagination(new URL("https://x/?limit=5")).limit, 5);
  assertEquals(parsePagination(new URL("https://x/")).limit, 25);
});

Deno.test("parseFields intersects with allow-list", () => {
  const url = new URL("https://x/?fields=id,name");
  assertEquals(parseFields(url, ["id", "name", "slug"]), ["id", "name"]);
});

Deno.test("parseFields rejects unknown fields", () => {
  const url = new URL("https://x/?fields=id,secret");
  assertThrows(() => parseFields(url, ["id", "name"]));
});

Deno.test("parseFields undefined when not requested", () => {
  assertEquals(parseFields(new URL("https://x/"), ["id"]), undefined);
});

Deno.test("openApiDoc advertises v1 core surface", () => {
  const doc = openApiDoc();
  assertEquals(doc.openapi, "3.1.0");
  assertEquals(doc.info.version, API_VERSION);
  const paths = Object.keys(doc.paths);
  for (const p of [
    "/v1/health",
    "/v1/me",
    "/v1/tools",
    "/v1/tools/{slug}",
    "/v1/events",
    "/v1/orgs",
    "/v1/orgs/{id}",
    "/v1/workspaces",
    "/v1/workspaces/{id}",
    "/v1/collections",
    "/v1/collections/{slug}",
    "/v1/ai/runs",
    "/v1/ai/runs/{id}",
    "/v1/webhooks",
    "/v1/webhooks/{id}",
  ]) {
    assert(paths.includes(p), `missing path ${p}`);
  }
});

Deno.test("Wave 1 route matchers extract ids/slugs", async () => {
  const { matchOrgPath, matchWorkspacePath } = await import("../_shared/rest-v1/routes-orgs.ts");
  const { matchCollectionPath } = await import("../_shared/rest-v1/routes-collections.ts");
  const { matchAIRunPath } = await import("../_shared/rest-v1/routes-ai-runs.ts");
  const { matchWebhookPath } = await import("../_shared/rest-v1/routes-webhooks-mgmt.ts");
  const uuid = "11111111-2222-3333-4444-555555555555";
  assertEquals(matchOrgPath(`/v1/orgs/${uuid}`), uuid);
  assertEquals(matchOrgPath("/v1/orgs"), null);
  assertEquals(matchWorkspacePath(`/v1/workspaces/${uuid}`), uuid);
  assertEquals(matchCollectionPath("/v1/collections/best-pdf-tools"), "best-pdf-tools");
  assertEquals(matchAIRunPath(`/v1/ai/runs/${uuid}`), uuid);
  assertEquals(matchWebhookPath(`/v1/webhooks/${uuid}`), uuid);
  // Delivery replay path has more segments — must not match the CRUD id matcher.
  assertEquals(matchWebhookPath(`/v1/webhooks/deliveries/${uuid}/replay`), null);
});

Deno.test("openApiDoc declares bearer + apiKey security schemes", () => {
  const doc = openApiDoc();
  const schemes = doc.components.securitySchemes as Record<string, unknown>;
  assert("bearerAuth" in schemes);
  assert("apiKey" in schemes);
});

Deno.test("openApiDoc defines RFC 7807 Problem schema", () => {
  const doc = openApiDoc();
  const schemas = doc.components.schemas as Record<string, { properties: Record<string, unknown> }>;
  assert("Problem" in schemas, "Problem schema missing");
  for (const key of ["type", "title", "status", "detail", "correlation_id"]) {
    assert(key in schemas.Problem.properties, `Problem.${key} missing`);
  }
});

Deno.test("/v1/events documents problem+json errors and idempotency header", () => {
  const doc = openApiDoc();
  const events = (doc.paths as Record<string, any>)["/v1/events"].post;
  const headerNames = (events.parameters ?? []).map((p: any) => p.name);
  assert(headerNames.includes("X-Idempotency-Key"), "idempotency header not documented");
  for (const status of ["400", "401", "409", "429"]) {
    const resp = events.responses[status];
    assert(resp, `missing ${status} response`);
    assert(resp.content?.["application/problem+json"], `${status} not problem+json`);
  }
});

Deno.test("admin replay route is documented with admin-only guards", () => {
  const doc = openApiDoc();
  const path = (doc.paths as Record<string, any>)["/v1/webhooks/deliveries/{id}/replay"];
  assert(path, "replay path missing");
  const op = path.post;
  assert(op, "replay POST missing");
  // Requires bearer auth (admin gated in handler)
  assert(Array.isArray(op.security) && op.security.length > 0, "replay must be secured");
  // 403 must be documented as problem+json since only admins can replay.
  for (const status of ["401", "403", "404"]) {
    const resp = op.responses[status];
    assert(resp, `missing ${status} response`);
    assert(resp.content?.["application/problem+json"], `${status} not problem+json`);
  }
});

const { matchReplayDeliveryPath } = await import("../_shared/rest-v1/routes-webhooks.ts");

Deno.test("matchReplayDeliveryPath extracts uuid segment", () => {
  const id = "11111111-2222-3333-4444-555555555555";
  assertEquals(matchReplayDeliveryPath(`/v1/webhooks/deliveries/${id}/replay`), id);
});

Deno.test("matchReplayDeliveryPath rejects unrelated paths", () => {
  assertEquals(matchReplayDeliveryPath("/v1/tools"), null);
  assertEquals(matchReplayDeliveryPath("/v1/webhooks/deliveries//replay"), null);
});


