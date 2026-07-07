// Phase 4b: CMS write-path. Seeds/syncs the static catalog into the
// `categories` and `tools` tables so the CMS can take over as source of truth.
// Idempotent — uses upsert by slug. Safe to re-run.
import { supabase } from "@/integrations/supabase/client";
import { categories as staticCategories } from "@/lib/toolCategories";

export type SyncReport = {
  categoriesUpserted: number;
  toolsUpserted: number;
  errors: string[];
};

function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function hrefToSlug(href: string): string {
  return href.replace(/^\/+/, "").split("/").pop() || href;
}

export async function syncCatalogToCms(): Promise<SyncReport> {
  const report: SyncReport = { categoriesUpserted: 0, toolsUpserted: 0, errors: [] };

  const categoryRows = staticCategories.map((c, i) => ({
    slug: slugify(c.label),
    name: c.label,
    sort_order: i,
    status: "published",
  }));

  const { data: catData, error: catErr } = await supabase
    .from("categories")
    .upsert(categoryRows, { onConflict: "slug" })
    .select("id, slug");
  if (catErr) {
    report.errors.push(`categories: ${catErr.message}`);
    return report;
  }
  report.categoriesUpserted = catData?.length ?? 0;
  const catBySlug = new Map((catData ?? []).map((r) => [r.slug, r.id]));

  const toolRows: any[] = [];
  const seen = new Set<string>();
  for (const cat of staticCategories) {
    const catId = catBySlug.get(slugify(cat.label));
    cat.tools.forEach((t, i) => {
      const slug = hrefToSlug(t.href);
      if (seen.has(slug)) return;
      seen.add(slug);
      toolRows.push({
        slug,
        name: t.title,
        description: t.description,
        category_id: catId ?? null,
        tags: t.tags ?? [],
        status: "published",
        is_popular: !!t.isPopular,
        is_new: !!t.isNew,
        sort_order: i,
      });
    });
  }

  // Chunk to keep payloads small.
  const chunkSize = 100;
  for (let i = 0; i < toolRows.length; i += chunkSize) {
    const chunk = toolRows.slice(i, i + chunkSize);
    const { data, error } = await supabase
      .from("tools")
      .upsert(chunk, { onConflict: "slug" })
      .select("id");
    if (error) {
      report.errors.push(`tools[${i}]: ${error.message}`);
      continue;
    }
    report.toolsUpserted += data?.length ?? 0;
  }

  return report;
}
