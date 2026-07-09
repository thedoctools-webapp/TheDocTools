// Auto-generated OpenAPI 3.1 spec for the public REST v1 surface.
// Read from `openapi_specs` table (curated) with a stable static fallback so
// the developer portal never 404s while an admin edits the spec.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { corsHeaders } from "../_shared/cors.ts";

const admin = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
);

const FALLBACK = {
  openapi: "3.1.0",
  info: {
    title: "DocTools REST API",
    version: "1.0.0",
    description: "Client-side document tools + workspace / AI orchestration API.",
  },
  servers: [{ url: "https://api.doctools.app/v1" }],
  paths: {
    "/tools": {
      get: {
        summary: "List published tools",
        parameters: [
          { name: "category", in: "query", schema: { type: "string" } },
          { name: "limit", in: "query", schema: { type: "integer", maximum: 100 } },
        ],
        responses: { "200": { description: "OK" } },
      },
    },
    "/ai/run": {
      post: {
        summary: "Execute an AI prompt (short/interactive)",
        security: [{ bearerAuth: [] }],
        responses: { "200": { description: "Stream" }, "402": { description: "No credits" } },
      },
    },
    "/ai/run-heavy": {
      post: {
        summary: "Execute a long-running AI task (5 credits)",
        security: [{ bearerAuth: [] }],
        responses: { "200": { description: "Stream" } },
      },
    },
    "/analytics/ingest": {
      post: {
        summary: "Batched analytics event ingestion (max 500 per call)",
        responses: { "200": { description: "OK" } },
      },
    },
  },
  components: {
    securitySchemes: {
      bearerAuth: { type: "http", scheme: "bearer", bearerFormat: "JWT" },
    },
  },
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const { data } = await admin
      .from("openapi_specs")
      .select("spec")
      .eq("status", "published")
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    const spec = data?.spec ?? FALLBACK;
    return new Response(JSON.stringify(spec, null, 2), {
      headers: { ...corsHeaders, "content-type": "application/json" },
    });
  } catch {
    return new Response(JSON.stringify(FALLBACK, null, 2), {
      headers: { ...corsHeaders, "content-type": "application/json" },
    });
  }
});
