// AI tool recommendations for the catalog page.
// Given a free-text need, returns up to 5 published tools from the catalog,
// ranked by Lovable AI (Gemini) against the live `tools` table.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { generateText, Output } from "npm:ai@4.3.16";
import { z } from "npm:zod@3.23.8";
import { corsHeaders } from "../_shared/cors.ts";
import { enforceRateLimit } from "../_shared/rate-limit.ts";
import {
  createLovableAiGatewayProvider,
  getLovableAiGatewayResponseHeaders,
  getLovableAiGatewayRunId,
} from "../_shared/ai-gateway.ts";

const BodySchema = z.object({
  query: z.string().min(2).max(300),
  limit: z.number().int().min(1).max(5).default(4),
});

const ResultSchema = z.object({
  recommendations: z.array(
    z.object({
      slug: z.string(),
      reason: z.string(),
    }),
  ),
});

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") {
    return new Response("Method Not Allowed", { status: 405, headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) {
      return Response.json({ error: "unauthorized" }, { status: 401, headers: corsHeaders });
    }
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );
    const { data: authData, error: authError } = await supabase.auth.getUser(authHeader.slice(7));
    if (authError || !authData.user) {
      return Response.json({ error: "unauthorized" }, { status: 401, headers: corsHeaders });
    }
    const rateLimited = await enforceRateLimit(req, "tool-recommend", 10, 60, corsHeaders);
    if (rateLimited) return rateLimited;

    const parsed = BodySchema.safeParse(await req.json());
    if (!parsed.success) {
      return Response.json(
        { error: parsed.error.flatten().fieldErrors },
        { status: 400, headers: corsHeaders },
      );
    }
    const { query, limit } = parsed.data;

    const { data: tools, error } = await supabase
      .from("tools")
      .select("slug, name, title, description, category_label, link")
      .eq("is_published", true)
      .limit(1000);
    if (error) throw error;

    const catalog = (tools ?? []).map((t) => ({
      slug: t.slug as string,
      name: (t.title || t.name) as string,
      desc: ((t.description ?? "") as string).slice(0, 120),
      cat: (t.category_label ?? "") as string,
      link: (t.link ?? `/${t.slug}`) as string,
    }));
    if (catalog.length === 0) {
      return Response.json({ recommendations: [] }, { headers: corsHeaders });
    }

    const key = Deno.env.get("LOVABLE_API_KEY");
    if (!key) {
      return Response.json({ error: "AI is not configured" }, { status: 500, headers: corsHeaders });
    }

    const gateway = createLovableAiGatewayProvider(key, getLovableAiGatewayRunId(req));
    const model = gateway("google/gemini-3.5-flash");

    const prompt = [
      "Pick the best tools for the user's need from the catalog below.",
      `User need: ${query}`,
      "",
      "Catalog (slug | name | description | category):",
      catalog.map((c) => `- ${c.slug} | ${c.name} | ${c.desc} | ${c.cat}`).join("\n"),
      "",
      `Return up to ${limit} recommendations, best first. Use only slugs from the list. Reason must be one short sentence.`,
    ].join("\n");

    let output;
    try {
      const result = await generateText({
        model,
        prompt,
        output: Output.object({ schema: ResultSchema }),
      });
      output = result.output;
    } catch (err) {
      console.error("[tool-recommend] AI call failed", err);
      return Response.json(
        { error: "Recommendation failed", details: (err as Error).message },
        { status: 502, headers: corsHeaders },
      );
    }

    const bySlug = new Map(catalog.map((c) => [c.slug, c]));
    const recommendations = (output?.recommendations ?? [])
      .filter((r) => bySlug.has(r.slug))
      .slice(0, limit)
      .map((r) => {
        const t = bySlug.get(r.slug)!;
        return { slug: t.slug, title: t.name, description: t.desc, href: t.link, reason: r.reason };
      });

    return Response.json(
      { recommendations },
      { headers: getLovableAiGatewayResponseHeaders(undefined, corsHeaders) },
    );
  } catch (err) {
    console.error("[tool-recommend] error", err);
    return Response.json({ error: (err as Error).message }, { status: 500, headers: corsHeaders });
  }
});
