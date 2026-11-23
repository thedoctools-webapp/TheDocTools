// Wave 5 | AI-assisted categorization.
// Given a tool's name and description, returns ranked category node suggestions
// from the active `tools` taxonomy. Uses Lovable AI (Gemini) to score matches
// against the live tree, so no code changes are needed when categories evolve.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { generateText, Output } from "npm:ai@4.3.16";
import { z } from "npm:zod@3.23.8";
import { corsHeaders } from "../_shared/cors.ts";
import { requirePlatformAdminRequest } from "../_shared/authz.ts";
import {
  createLovableAiGatewayProvider,
  getLovableAiGatewayResponseHeaders,
  getLovableAiGatewayRunId,
} from "../_shared/ai-gateway.ts";

const BodySchema = z.object({
  tool_name: z.string().min(1).max(200),
  tool_description: z.string().max(2000).default(""),
  taxonomy_code: z.string().max(64).default("tools"),
  limit: z.number().int().min(1).max(10).default(5),
});

const SuggestionSchema = z.object({
  suggestions: z.array(
    z.object({
      category_id: z.string(),
      slug: z.string(),
      confidence: z.number(),
      reason: z.string(),
    }),
  ),
});

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") {
    return new Response("Method Not Allowed", { status: 405, headers: corsHeaders });
  }
  const authDenied = await requirePlatformAdminRequest(req);
  if (authDenied) return authDenied;

  try {
    const parsed = BodySchema.safeParse(await req.json());
    if (!parsed.success) {
      return Response.json(
        { error: parsed.error.flatten().fieldErrors },
        { status: 400, headers: corsHeaders },
      );
    }
    const { tool_name, tool_description, taxonomy_code, limit } = parsed.data;

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );

    // Pull the live public taxonomy tree. Keep it compact for the prompt.
    const { data: nodes, error: treeErr } = await supabase.rpc("get_category_tree", {
      _taxonomy_code: taxonomy_code,
    });
    if (treeErr) throw treeErr;

    const catalog = (nodes ?? [])
      .filter((n: { status: string; visibility: string }) =>
        n.status === "published" && n.visibility === "public"
      )
      .map((n: {
        id: string; slug: string; display_name: string;
        short_description: string | null; path: string; depth: number;
      }) => ({
        id: n.id,
        slug: n.slug,
        name: n.display_name,
        desc: n.short_description ?? "",
        path: n.path,
        depth: n.depth,
      }));

    if (catalog.length === 0) {
      return Response.json({ suggestions: [] }, { headers: corsHeaders });
    }

    const key = Deno.env.get("LOVABLE_API_KEY");
    if (!key) {
      return Response.json(
        { error: "AI is not configured" },
        { status: 500, headers: corsHeaders },
      );
    }

    const initialRunId = getLovableAiGatewayRunId(req);
    const gateway = createLovableAiGatewayProvider(key, initialRunId);
    const model = gateway("google/gemini-3.5-flash");

    const prompt = [
      "Task: rank the best category matches for a new tool from the given taxonomy.",
      `Tool name: ${tool_name}`,
      `Tool description: ${tool_description || "(none)"}`,
      "",
      "Available categories (id, slug, name, short description, path):",
      catalog.map((c) =>
        `- ${c.id} | ${c.slug} | ${c.name} | ${c.desc.slice(0, 120)} | ${c.path}`
      ).join("\n"),
      "",
      `Return up to ${limit} suggestions ordered by confidence (0..1). Only use ids from the list above. Prefer leaf categories over roots when they fit.`,
    ].join("\n");

    let output;
    try {
      const result = await generateText({
        model,
        prompt,
        output: Output.object({ schema: SuggestionSchema }),
      });
      output = result.output;
    } catch (err) {
      console.error("[category-suggest] AI call failed", err);
      return Response.json(
        { error: "AI suggestion failed", details: (err as Error).message },
        { status: 502, headers: corsHeaders },
      );
    }

    // Clamp + validate ids against the catalog.
    const valid = new Set(catalog.map((c) => c.id));
    const suggestions = (output?.suggestions ?? [])
      .filter((s) => valid.has(s.category_id))
      .slice(0, limit)
      .map((s) => ({
        ...s,
        confidence: Math.max(0, Math.min(1, s.confidence)),
      }));

    return Response.json(
      { suggestions },
      { headers: getLovableAiGatewayResponseHeaders(undefined, corsHeaders) },
    );
  } catch (err) {
    console.error("[category-suggest] error", err);
    return Response.json(
      { error: (err as Error).message },
      { status: 500, headers: corsHeaders },
    );
  }
});
