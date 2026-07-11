// Wave 3 | OpenAPI 3.1 descriptor for rest-v1.
export const API_VERSION = "v1";

export function openApiDoc() {
  return {
    openapi: "3.1.0",
    info: { title: "DocTools REST API", version: API_VERSION },
    servers: [{ url: `/functions/v1/rest-v1` }],
    paths: {
      "/v1/health": { get: { summary: "Liveness", responses: { "200": { description: "OK" } } } },
      "/v1/me": {
        get: {
          summary: "Current caller",
          security: [{ bearerAuth: [] }, { apiKey: [] }],
          responses: { "200": { description: "Caller profile" }, "401": { description: "Unauthorized" } },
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
          responses: { "200": { description: "OK" } },
        },
      },
      "/v1/tools/{slug}": {
        get: {
          summary: "Fetch a published tool by slug",
          parameters: [
            { name: "slug", in: "path", required: true, schema: { type: "string" } },
            { name: "fields", in: "query", schema: { type: "string" } },
          ],
          responses: { "200": { description: "OK" }, "404": { description: "Not found" } },
        },
      },
      "/v1/events": {
        post: {
          summary: "Emit a domain event",
          security: [{ bearerAuth: [] }, { apiKey: [] }],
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
          responses: { "200": { description: "Accepted" }, "409": { description: "Conflict" } },
        },
      },
    },
    components: {
      securitySchemes: {
        bearerAuth: { type: "http", scheme: "bearer", bearerFormat: "JWT" },
        apiKey: { type: "http", scheme: "bearer" },
      },
    },
  };
}
