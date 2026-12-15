// Phase 6 | Sitemap manager: generated from the catalogue, with manual excludes.
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Switch } from "@/components/ui/switch";
import { supabase } from "@/integrations/supabase/client";
import { PageHeading, Panel, EmptyState } from "../dashUi";

const Sitemap = () => {
  const qc = useQueryClient();

  const { data } = useQuery({
    queryKey: ["sitemap-manager"],
    queryFn: async () => {
      const [tools, posts, overrides] = await Promise.all([
        supabase.from("tools").select("slug").is("deleted_at", null).eq("status", "published").order("slug").limit(500),
        supabase.from("blog_posts").select("slug").eq("status", "published").limit(200),
        supabase.from("sitemap_overrides").select("path, is_excluded"),
      ]);
      const excluded = new Set(
        (overrides.data ?? []).filter((o) => o.is_excluded).map((o) => o.path),
      );
      const paths = [
        ...(tools.data ?? []).map((t) => `/${t.slug}`),
        ...(posts.data ?? []).map((p) => `/blog/${p.slug}`),
      ];
      return { paths, excluded };
    },
  });

  const toggle = async (path: string, excluded: boolean) => {
    const { error } = await supabase
      .from("sitemap_overrides")
      .upsert({ path, is_excluded: excluded } as never, { onConflict: "path" });
    if (error) {
      toast.error("Could not save", { description: error.message });
      return;
    }
    qc.invalidateQueries({ queryKey: ["sitemap-manager"] });
  };

  return (
    <>
      <PageHeading
        title="Sitemap"
        description={`${data?.paths.length ?? 0} URLs generated from the catalogue and blog.`}
      />
      <Panel title="URLs">
        {!data || data.paths.length === 0 ? (
          <EmptyState title="Nothing to list yet" />
        ) : (
          <ul className="max-h-[32rem] divide-y overflow-auto">
            {data.paths.map((p) => (
              <li key={p} className="flex items-center justify-between gap-3 py-2 text-sm">
                <code className="min-w-0 truncate text-foreground">{p}</code>
                <span className="flex items-center gap-2 text-xs text-muted-foreground">
                  Included
                  <Switch
                    checked={!data.excluded.has(p)}
                    aria-label={`Include ${p} in the sitemap`}
                    onCheckedChange={(v) => toggle(p, !v)}
                  />
                </span>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </>
  );
};

export default Sitemap;
