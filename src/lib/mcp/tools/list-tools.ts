import { createClient } from "@supabase/supabase-js";
import { defineTool, type ToolContext } from "@lovable.dev/mcp-js";
import { z } from "zod";

function anonClient() {
  return createClient(
    process.env.SUPABASE_URL!,
    process.env.SUPABASE_PUBLISHABLE_KEY!,
    { auth: { persistSession: false, autoRefreshToken: false } },
  );
}

export default defineTool({
  name: "list_tools",
  title: "List DocTools tools",
  description:
    "List published DocTools tools, optionally filtered by category slug or a text query on name/description.",
  inputSchema: {
    category: z
      .string()
      .trim()
      .min(1)
      .optional()
      .describe("Category slug to filter by (e.g. 'pdf', 'image', 'developer')."),
    query: z
      .string()
      .trim()
      .min(1)
      .optional()
      .describe("Free-text substring matched against tool name/description."),
    limit: z.number().int().min(1).max(100).optional().describe("Max rows (default 25)."),
  },
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: async ({ category, query, limit }, _ctx: ToolContext) => {
    const supabase = anonClient();
    let q = supabase
      .from("tools")
      .select("slug, name, description, category_id, is_ai")
      .eq("status", "published")
      .limit(limit ?? 25);
    if (category) q = q.eq("category_id", category);
    if (query) q = q.or(`name.ilike.%${query}%,description.ilike.%${query}%`);
    const { data, error } = await q;
    if (error) {
      return { content: [{ type: "text", text: error.message }], isError: true };
    }
    return {
      content: [{ type: "text", text: JSON.stringify(data ?? [], null, 2) }],
      structuredContent: { tools: data ?? [] },
    };
  },
});
