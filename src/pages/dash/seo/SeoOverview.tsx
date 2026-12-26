// Phase 6 | SEO overview: missing meta, duplicate titles, tool-count check.
import { useQuery } from "@tanstack/react-query";
import { AlertTriangle, CheckCircle2 } from "lucide-react";
import KpiCard from "@/components/app/KpiCard";
import { readAllRows } from "@/lib/accountExport";
import { supabase } from "@/integrations/supabase/client";
import { allTools } from "@/lib/toolCategories";
import { catalogToolHead } from "@/seo/catalogToolHead";
import { applyMetadataOverride, type MetadataOverride } from "@/seo/metadataValidation";
import { PageHeading, Panel } from "../dashUi";

const SeoOverview = () => {
  const { data, isLoading, error } = useQuery({
    queryKey: ["seo-overview"],
    queryFn: async () => {
      const overrides = await readAllRows<MetadataOverride>("SEO overrides", (lo, hi) =>
        supabase.from("seo_metadata").select("path,title,description,is_active,robots,canonical_url,og_image").order("id").range(lo, hi));
      const heads = allTools.map((tool) => {
        const h = catalogToolHead(tool);
        const o = overrides.find((r) => r.path === tool.href && r.is_active);
        return applyMetadataOverride(h, o);
      });
      const titles = new Map<string, number>();
      heads.forEach((h) => titles.set(h.title, (titles.get(h.title) ?? 0) + 1));
      return { toolCount: allTools.length, contentRows: overrides.length, missingMeta: heads.filter((h) => !h.description.trim()).length,
        duplicates: [...titles.values()].filter((n) => n > 1).length };
    },
  });

  return (
    <>
      <PageHeading title="SEO overview" description="Code-defined tool metadata plus active editorial overrides. These are inventory checks, not evidence of Google indexing." />
      {isLoading && <p role="status">Loading SEO checks...</p>}
      {error && <p role="alert" className="mb-4 text-destructive">SEO data could not be loaded.</p>}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard label="Tools in catalogue" value={data?.toolCount ?? "-"} />
        <KpiCard label="Editorial overrides" value={data?.contentRows ?? "-"} />
        <KpiCard label="Missing meta description" value={data?.missingMeta ?? "-"} icon={AlertTriangle} />
        <KpiCard label="Duplicate titles" value={data?.duplicates ?? "-"} icon={AlertTriangle} />
      </div>

      <div className="mt-6">
        <Panel title="Tool count reconciliation">
          <p className="text-sm text-muted-foreground">Source: shipped tool catalogue and seo_metadata. {data?.toolCount ?? "-"} tool routes are checked. Article and documentation validation is recorded by the build-output audit.</p>
          <p className="mt-3 text-sm text-muted-foreground">Google Search Console: not connected. Indexed URL counts, clicks and impressions are unavailable. Robots rules and unused SEO tables do not automatically change public output.</p>
        </Panel>
      </div>
    </>
  );
};

export default SeoOverview;
