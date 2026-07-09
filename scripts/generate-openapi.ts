// Auto-generates public/openapi.json from Zod schemas in src/validation/schemas.
// Run: bun scripts/generate-openapi.ts
// The developer portal + /functions/v1/openapi-spec fall back to this file.
import { writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { zodToJsonSchema } from "zod-to-json-schema";
import { ListToolsQuerySchema, ToolSlugParamSchema } from "../src/validation/schemas/catalog/tool";
import {
  ProfileRowSchema,
  UpdateProfileRequestSchema,
} from "../src/validation/schemas/identity/profile";

const version = "1.0.0";

const schemas = {
  ListToolsQuery: zodToJsonSchema(ListToolsQuerySchema, { target: "openApi3" }),
  ToolSlugParam: zodToJsonSchema(ToolSlugParamSchema, { target: "openApi3" }),
  Profile: zodToJsonSchema(ProfileRowSchema, { target: "openApi3" }),
  UpdateProfileRequest: zodToJsonSchema(UpdateProfileRequestSchema, { target: "openApi3" }),
  Problem: {
    type: "object",
    properties: {
      type: { type: "string", format: "uri" },
      title: { type: "string" },
      status: { type: "integer" },
      detail: { type: "string" },
      instance: { type: "string" },
    },
    required: ["type", "title", "status"],
  },
};

const spec = {
  openapi: "3.1.0",
  info: {
    title: "DocTools REST API",
    version,
    description:
      "Auto-generated from Zod schemas. Errors follow RFC 7807 (application/problem+json).",
  },
  servers: [{ url: "https://thedoctools.lovable.app/functions/v1/rest-v1", description: "Prod" }],
  security: [{ bearerAuth: [] }, { apiKey: [] }],
  paths: {
    "/tools": {
      get: {
        summary: "List tools",
        tags: ["Catalog"],
        parameters: [
          { name: "page", in: "query", schema: { type: "integer", minimum: 1 } },
          { name: "page_size", in: "query", schema: { type: "integer", minimum: 1, maximum: 100 } },
          { name: "category_id", in: "query", schema: { type: "string", format: "uuid" } },
          { name: "is_ai", in: "query", schema: { type: "string", enum: ["true", "false"] } },
        ],
        responses: {
          "200": { description: "OK" },
          "429": { description: "Rate limited", content: { "application/problem+json": { schema: { $ref: "#/components/schemas/Problem" } } } },
        },
      },
    },
    "/tools/{slug}": {
      get: {
        summary: "Get a tool by slug",
        tags: ["Catalog"],
        parameters: [{ name: "slug", in: "path", required: true, schema: { type: "string" } }],
        responses: {
          "200": { description: "OK" },
          "404": { description: "Not found", content: { "application/problem+json": { schema: { $ref: "#/components/schemas/Problem" } } } },
        },
      },
    },
    "/profile": {
      get: {
        summary: "Get current profile",
        tags: ["Identity"],
        security: [{ bearerAuth: [] }],
        responses: {
          "200": { description: "OK", content: { "application/json": { schema: { $ref: "#/components/schemas/Profile" } } } },
          "401": { description: "Unauthorized" },
        },
      },
      patch: {
        summary: "Update current profile",
        tags: ["Identity"],
        security: [{ bearerAuth: [] }],
        requestBody: {
          required: true,
          content: { "application/json": { schema: { $ref: "#/components/schemas/UpdateProfileRequest" } } },
        },
        responses: {
          "200": { description: "OK", content: { "application/json": { schema: { $ref: "#/components/schemas/Profile" } } } },
          "400": { description: "Validation error", content: { "application/problem+json": { schema: { $ref: "#/components/schemas/Problem" } } } },
        },
      },
    },
  },
  components: {
    securitySchemes: {
      bearerAuth: { type: "http", scheme: "bearer", bearerFormat: "JWT" },
      apiKey: { type: "apiKey", in: "header", name: "X-API-Key" },
    },
    schemas,
  },
  tags: [
    { name: "Catalog", description: "Tools and categories" },
    { name: "Identity", description: "User profile and account" },
  ],
};

const out = resolve(process.cwd(), "public/openapi.json");
writeFileSync(out, JSON.stringify(spec, null, 2));
console.log(`Wrote ${out} (v${version})`);
