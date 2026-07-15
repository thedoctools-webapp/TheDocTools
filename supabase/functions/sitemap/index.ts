// Serves sitemap.xml from published tools + blog posts + docs + dynamic categories.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { corsHeaders } from "../_shared/cors.ts";

const SITE = "https://thedoctools.lovable.app";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  );

  const [tools, posts, docs, categories] = await Promise.all([
    supabase.from("tools").select("slug, updated_at").eq("status", "published"),
    supabase.from("blog_posts").select("slug, updated_at").eq("status", "published"),
    supabase.from("doc_pages").select("slug, updated_at").eq("status", "published"),
    supabase
      .from("category_nodes")
      .select("path, updated_at, seo")
      .eq("status", "published")
      .eq("visibility", "public")
      .is("deleted_at", null),
  ]);

  type Entry = { loc: string; lastmod?: string; priority?: string };
  const entries: Entry[] = [{ loc: `${SITE}/`, priority: "1.0" }];

  tools.data?.forEach((t) =>
    entries.push({ loc: `${SITE}/tools/${t.slug}`, lastmod: t.updated_at, priority: "0.8" }),
  );
  posts.data?.forEach((p) =>
    entries.push({ loc: `${SITE}/blog/${p.slug}`, lastmod: p.updated_at, priority: "0.6" }),
  );
  docs.data?.forEach((d) =>
    entries.push({ loc: `${SITE}/docs/${d.slug}`, lastmod: d.updated_at, priority: "0.6" }),
  );
  // Dynamic category paths: convert materialized "root/child" path into /categories/<slug>
  categories.data?.forEach((c: { path: string; updated_at: string; seo?: { indexable?: boolean } }) => {
    if (!c.path) return;
    if (c.seo && c.seo.indexable === false) return;
    entries.push({
      loc: `${SITE}/categories/${c.path}`,
      lastmod: c.updated_at,
      priority: "0.7",
    });
  });

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${entries
  .map(
    (e) =>
      `  <url><loc>${e.loc}</loc>${e.lastmod ? `<lastmod>${e.lastmod}</lastmod>` : ""}${
        e.priority ? `<priority>${e.priority}</priority>` : ""
      }</url>`,
  )
  .join("\n")}
</urlset>`;

  return new Response(xml, {
    headers: {
      ...corsHeaders,
      "content-type": "application/xml",
      "cache-control": "public, max-age=3600",
    },
  });
});
