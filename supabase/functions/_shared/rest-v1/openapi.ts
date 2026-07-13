// Wave 3 | OpenAPI 3.1 descriptor for rest-v1.
// Phase 3: documents RFC 7807 problem+json error responses.
export const API_VERSION = "v1";

const problemRef = { $ref: "#/components/schemas/Problem" };
const problemResponse = (description: string) => ({
  description,
  content: { "application/problem+json": { schema: problemRef } },
});

const standardErrors = {
  "400": problemResponse("Bad request (validation)"),
  "401": problemResponse("Unauthorized"),
  "403": problemResponse("Forbidden"),
  "404": problemResponse("Not found"),
  "409": problemResponse("Conflict (idempotency reuse)"),
  "429": problemResponse("Rate limited"),
  "500": problemResponse("Internal error"),
};

export function openApiDoc() {
  return {
    openapi: "3.1.0",
    info: {
      title: "DocTools REST API",
      version: API_VERSION,
      description:
        "Errors are returned as RFC 7807 problem+json documents. Mutating endpoints accept an optional `X-Idempotency-Key` header; retries with the same key return the original response.",
    },
    servers: [{ url: `/functions/v1/rest-v1` }],
    paths: {
      "/v1/health": {
        get: {
          summary: "Liveness",
          responses: { "200": { description: "OK" }, "500": problemResponse("Internal error") },
        },
      },
      "/v1/openapi.json": {
        get: { summary: "OpenAPI descriptor", responses: { "200": { description: "OK" } } },
      },
      "/v1/me": {
        get: {
          summary: "Current caller",
          security: [{ bearerAuth: [] }, { apiKey: [] }],
          responses: {
            "200": { description: "Caller profile" },
            "401": problemResponse("Unauthorized"),
            "429": problemResponse("Rate limited"),
            "500": problemResponse("Internal error"),
          },
        },
      },
      "/v1/tools": {
        get: {
          summary: "List published tools",
          parameters: [
            { name: "limit", in: "query", schema: { type: "integer", minimum: 1, maximum: 100 } },
            { name: "cursor", in: "query", schema: { type: "string" }, description: "Opaque cursor from previous page." },
            { name: "fields", in: "query", schema: { type: "string" }, description: "Comma-separated projection." },
            { name: "category_id", in: "query", schema: { type: "string", format: "uuid" } },
            { name: "is_ai", in: "query", schema: { type: "string", enum: ["true", "false"] } },
          ],
          responses: {
            "200": { description: "OK" },
            "400": problemResponse("Bad request (invalid cursor / fields)"),
            "429": problemResponse("Rate limited"),
            "500": problemResponse("Internal error"),
          },
        },
      },
      "/v1/tools/{slug}": {
        get: {
          summary: "Fetch a published tool by slug",
          parameters: [
            { name: "slug", in: "path", required: true, schema: { type: "string" } },
            { name: "fields", in: "query", schema: { type: "string" } },
          ],
          responses: {
            "200": { description: "OK" },
            "404": problemResponse("Not found"),
            "429": problemResponse("Rate limited"),
            "500": problemResponse("Internal error"),
          },
        },
      },
      "/v1/events": {
        post: {
          summary: "Emit a domain event",
          security: [{ bearerAuth: [] }, { apiKey: [] }],
          parameters: [
            {
              name: "X-Idempotency-Key",
              in: "header",
              required: false,
              schema: { type: "string", maxLength: 200 },
              description:
                "Opaque idempotency token. Reusing the same key with an identical body replays the stored response; reusing with a different body returns 409.",
            },
          ],
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  required: ["event_name"],
                  properties: {
                    event_name: { type: "string", maxLength: 120 },
                    aggregate_type: { type: "string" },
                    aggregate_id: { type: "string" },
                    payload: { type: "object" },
                  },
                },
              },
            },
          },
          responses: { "200": { description: "Accepted" }, ...standardErrors },
        },
      },
      "/v1/webhooks/deliveries/{id}/replay": {
        post: {
          summary: "Replay a webhook delivery (admin only)",
          description:
            "Resets a delivery back to `pending` so the delivery worker re-attempts it. Requires an admin caller. An evidence artifact is recorded for every replay.",
          security: [{ bearerAuth: [] }],
          parameters: [
            { name: "id", in: "path", required: true, schema: { type: "string", format: "uuid" } },
          ],
          responses: {
            "200": { description: "Delivery re-queued" },
            "400": problemResponse("Bad request (invalid id)"),
            "401": problemResponse("Unauthorized"),
            "403": problemResponse("Forbidden (not admin)"),
            "404": problemResponse("Delivery not found or not replayable"),
            "429": problemResponse("Rate limited"),
            "500": problemResponse("Internal error"),
          },
        },
      },
      "/v1/orgs": {
        get: {
          summary: "List organizations the caller belongs to",
          security: [{ bearerAuth: [] }, { apiKey: [] }],
          parameters: [
            { name: "limit", in: "query", schema: { type: "integer", minimum: 1, maximum: 100 } },
            { name: "cursor", in: "query", schema: { type: "string" } },
          ],
          responses: {
            "200": { description: "OK" },
            "401": problemResponse("Unauthorized"),
            "429": problemResponse("Rate limited"),
            "500": problemResponse("Internal error"),
          },
        },
      },
      "/v1/orgs/{id}": {
        get: {
          summary: "Fetch one organization the caller belongs to",
          security: [{ bearerAuth: [] }, { apiKey: [] }],
          parameters: [
            { name: "id", in: "path", required: true, schema: { type: "string", format: "uuid" } },
          ],
          responses: {
            "200": { description: "OK" },
            "400": problemResponse("Bad request"),
            "401": problemResponse("Unauthorized"),
            "404": problemResponse("Not found"),
            "500": problemResponse("Internal error"),
          },
        },
      },
      "/v1/workspaces": {
        get: {
          summary: "List workspaces the caller belongs to",
          security: [{ bearerAuth: [] }, { apiKey: [] }],
          parameters: [
            { name: "limit", in: "query", schema: { type: "integer", minimum: 1, maximum: 100 } },
            { name: "cursor", in: "query", schema: { type: "string" } },
          ],
          responses: {
            "200": { description: "OK" },
            "401": problemResponse("Unauthorized"),
            "429": problemResponse("Rate limited"),
            "500": problemResponse("Internal error"),
          },
        },
      },
      "/v1/workspaces/{id}": {
        get: {
          summary: "Fetch one workspace the caller belongs to",
          security: [{ bearerAuth: [] }, { apiKey: [] }],
          parameters: [
            { name: "id", in: "path", required: true, schema: { type: "string", format: "uuid" } },
          ],
          responses: {
            "200": { description: "OK" },
            "400": problemResponse("Bad request"),
            "401": problemResponse("Unauthorized"),
            "404": problemResponse("Not found"),
            "500": problemResponse("Internal error"),
          },
        },
      },
      "/v1/collections": {
        get: {
          summary: "List public collections (private collections shown when caller is curator)",
          parameters: [
            { name: "limit", in: "query", schema: { type: "integer", minimum: 1, maximum: 100 } },
            { name: "cursor", in: "query", schema: { type: "string" } },
          ],
          responses: {
            "200": { description: "OK" },
            "400": problemResponse("Bad request"),
            "429": problemResponse("Rate limited"),
            "500": problemResponse("Internal error"),
          },
        },
      },
      "/v1/collections/{slug}": {
        get: {
          summary: "Fetch a collection by slug",
          parameters: [
            { name: "slug", in: "path", required: true, schema: { type: "string" } },
          ],
          responses: {
            "200": { description: "OK" },
            "404": problemResponse("Not found"),
            "500": problemResponse("Internal error"),
          },
        },
      },
      "/v1/ai/runs": {
        get: {
          summary: "List AI runs owned by the caller",
          security: [{ bearerAuth: [] }, { apiKey: [] }],
          parameters: [
            { name: "limit", in: "query", schema: { type: "integer", minimum: 1, maximum: 100 } },
            { name: "cursor", in: "query", schema: { type: "string" } },
            { name: "fields", in: "query", schema: { type: "string" } },
          ],
          responses: {
            "200": { description: "OK" },
            "401": problemResponse("Unauthorized"),
            "429": problemResponse("Rate limited"),
            "500": problemResponse("Internal error"),
          },
        },
      },
      "/v1/ai/runs/{id}": {
        get: {
          summary: "Fetch one AI run (input/output stripped when retain=false)",
          security: [{ bearerAuth: [] }, { apiKey: [] }],
          parameters: [
            { name: "id", in: "path", required: true, schema: { type: "string", format: "uuid" } },
            { name: "fields", in: "query", schema: { type: "string" } },
          ],
          responses: {
            "200": { description: "OK" },
            "400": problemResponse("Bad request"),
            "401": problemResponse("Unauthorized"),
            "404": problemResponse("Not found"),
            "500": problemResponse("Internal error"),
          },
        },
      },
      "/v1/webhooks": {
        get: {
          summary: "List webhooks for a workspace",
          security: [{ bearerAuth: [] }, { apiKey: [] }],
          parameters: [
            { name: "workspace_id", in: "query", required: true, schema: { type: "string", format: "uuid" } },
            { name: "limit", in: "query", schema: { type: "integer", minimum: 1, maximum: 100 } },
            { name: "cursor", in: "query", schema: { type: "string" } },
          ],
          responses: {
            "200": { description: "OK" },
            "400": problemResponse("Bad request"),
            "401": problemResponse("Unauthorized"),
            "403": problemResponse("Forbidden"),
            "404": problemResponse("Workspace not found"),
            "500": problemResponse("Internal error"),
          },
        },
        post: {
          summary: "Create a webhook (workspace admin/owner)",
          security: [{ bearerAuth: [] }, { apiKey: [] }],
          parameters: [
            {
              name: "X-Idempotency-Key",
              in: "header",
              required: false,
              schema: { type: "string", maxLength: 200 },
            },
          ],
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  required: ["workspace_id", "url", "events", "secret"],
                  properties: {
                    workspace_id: { type: "string", format: "uuid" },
                    url: { type: "string", format: "uri", maxLength: 2048 },
                    description: { type: "string" },
                    events: { type: "array", items: { type: "string" }, minItems: 1, maxItems: 50 },
                    secret: { type: "string", minLength: 16, maxLength: 512 },
                    is_active: { type: "boolean" },
                  },
                },
              },
            },
          },
          responses: { "200": { description: "Created" }, ...standardErrors },
        },
      },
      "/v1/webhooks/{id}": {
        delete: {
          summary: "Delete a webhook (workspace admin/owner)",
          security: [{ bearerAuth: [] }, { apiKey: [] }],
          parameters: [
            { name: "id", in: "path", required: true, schema: { type: "string", format: "uuid" } },
          ],
          responses: {
            "200": { description: "Deleted" },
            "400": problemResponse("Bad request"),
            "401": problemResponse("Unauthorized"),
            "403": problemResponse("Forbidden"),
            "404": problemResponse("Not found"),
            "500": problemResponse("Internal error"),
          },
        },
      },
    },
    components: {
      securitySchemes: {
        bearerAuth: { type: "http", scheme: "bearer", bearerFormat: "JWT" },
        apiKey: { type: "http", scheme: "bearer" },
      },
      schemas: {
        Problem: {
          type: "object",
          description: "RFC 7807 problem details document.",
          required: ["type", "title", "status"],
          properties: {
            type: { type: "string", format: "uri", description: "URI identifier for the problem type." },
            title: { type: "string" },
            status: { type: "integer" },
            detail: { type: "string" },
            instance: { type: "string" },
            correlation_id: { type: "string" },
            errors: {
              type: "object",
              additionalProperties: true,
              description: "Field-level validation errors when applicable.",
            },
          },
        },
      },
    },
  };
}
