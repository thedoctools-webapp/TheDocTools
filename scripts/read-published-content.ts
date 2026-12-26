// Build-only, anonymous read. Never fall back to a privileged key or stale snapshot.
import { createClient } from "@supabase/supabase-js";
import { loadEnv } from "vite";
import { readAllRows } from "../src/lib/accountExport";
import { eligiblePublishedRows, isPublicSlug, type PublishedContent } from "../src/seo/publishedContent";
import { validateMetadataOverride, type MetadataOverride } from "../src/seo/metadataValidation";

export async function readPublishedContent(): Promise<PublishedContent> {
  const env = { ...loadEnv("production", process.cwd(), "VITE_"), ...process.env };
  const origin = env.VITE_SUPABASE_URL;
  const key = env.VITE_SUPABASE_PUBLISHABLE_KEY;
  if (!origin || !key) throw new Error("Public content connection missing; SEO build is incomplete.");
  const client = createClient(origin, key, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } });
  const common = "slug,title,excerpt,body_mdx,published_at,updated_at,reading_time_min,seo_title,seo_description,og_image,status,deleted_at";
  const [articles, docs] = await Promise.all([
    readAllRows<any>("published articles", (lo, hi) => client.from("blog_posts")
      .select(`${common},cover_image,author:blog_authors(name),category:blog_categories(name)`)
      .eq("status", "published").is("deleted_at", null).order("id").range(lo, hi)),
    readAllRows<any>("published documentation", (lo, hi) => client.from("doc_pages")
      .select(`${common},section:doc_sections(slug,name)`)
      .eq("status", "published").is("deleted_at", null).order("id").range(lo, hi)),
  ]);
  const publicOnly = (rows: any[]) => eligiblePublishedRows(rows).map(({ status, deleted_at, ...p }) => p);
  const publicDocs = publicOnly(docs);
  if (publicDocs.some((p) => !p.section || !isPublicSlug(p.section.slug))) throw new Error("Published documentation section inaccessible; SEO build stopped.");
  let overrides: MetadataOverride[] = [];
  try {
    overrides = await readAllRows<MetadataOverride>("public metadata overrides", (lo, hi) => client.from("seo_metadata")
      .select("path,title,description,canonical_url,robots,og_image,is_active").eq("is_active", true).order("id").range(lo, hi));
  } catch { console.warn("Optional metadata overrides unavailable; using code-defined metadata."); }
  return { articles: publicOnly(articles), docs: publicDocs, overrides: overrides.filter((r) => validateMetadataOverride(r).length === 0) };
}