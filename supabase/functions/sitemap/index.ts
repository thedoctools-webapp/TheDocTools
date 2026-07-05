// Serves sitemap.xml from published tools + blog posts + docs.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { corsHeaders } from "../_shared/cors.ts";

const SITE = "https://thedoctools.lovable.app";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  );

  const [tools, posts, docs] = await Promise.all([
    supabase.from("tools").select("slug, updated_at").eq("status", "published"),
    supabase.from("blog_posts").select("slug, updated_at").eq("status", "published"),
    supabase.from("doc_pages").select("slug, updated_at").eq("status", "published"),
  ]);

  const urls: string[] = [`${SITE}/`];
  tools.data?.forEach((t) => urls.push(`${SITE}/tools/${t.slug}`));
  posts.data?.forEach((p) => urls.push(`${SITE}/blog/${p.slug}`));
  docs.data?.forEach((d) => urls.push(`${SITE}/docs/${d.slug}`));

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((u) => `  <url><loc>${u}</loc></url>`).join("\n")}
</urlset>`;

  return new Response(xml, {
    headers: {
      ...corsHeaders,
      "content-type": "application/xml",
      "cache-control": "public, max-age=3600",
    },
  });
});
