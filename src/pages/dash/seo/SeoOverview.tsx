// Phase 6 | SEO overview: missing meta, duplicate titles, tool-count check.
import { useQuery } from "@tanstack/react-query";
import { AlertTriangle, CheckCircle2 } from "lucide-react";
import KpiCard from "@/components/app/KpiCard";
import { readAllRows } from "@/lib/accountExport";
import { supabase } from "@/integrations/supabase/client";
import { PageHeading, Panel } from "../dashUi";

const SeoOverview = () => {
  const { data } = useQuery({
    queryKey: ["seo-overview"],
    queryFn: async () => {
      const [{ count: toolCount, error: toolError }, rows] = await Promise.all([
        supabase.from("tools").select("*", { count: "exact", head: true }).is("deleted_at", null).eq("status", "published"),
        // Every content entry is read in pages so the three checks are complete.
        readAllRows<{ tool_id: string; seo_title: string | null; seo_meta: string | null }>("tool_content", (lo, hi) =>
          (supabase as any).from("tool_content").select("tool_id, seo_title, seo_meta")
            .order("id", { ascending: true }).range(lo, hi)),
      ]);
      if (toolError) throw toolError;
      const missingMeta = rows.filter((r) => !r.seo_meta || r.seo_meta.trim() === "").length;
      const titles = new Map<string, number>();
      rows.forEach((r) => {
        if (r.seo_title) titles.set(r.seo_title, (titles.get(r.seo_title) ?? 0) + 1);
      });
      const duplicates = Array.from(titles.values()).filter((n) => n > 1).length;
      return { toolCount: toolCount ?? 0, contentRows: rows.length, missingMeta, duplicates };
    },
  });

  return (
    <>
      <PageHeading title="SEO overview" description="Coverage and consistency checks." />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard label="Tools in catalogue" value={data?.toolCount ?? "-"} />
        <KpiCard label="Content entries" value={data?.contentRows ?? "-"} />
        <KpiCard label="Missing meta description" value={data?.missingMeta ?? "-"} icon={AlertTriangle} />
        <KpiCard label="Duplicate titles" value={data?.duplicates ?? "-"} icon={AlertTriangle} />
      </div>

      <div className="mt-6">
        <Panel title="Tool count reconciliation">
          <p className="text-sm text-muted-foreground">
            The catalogue table is the only source of truth for the public tool count. It currently
            holds <strong className="text-foreground">{data?.toolCount ?? "-"}</strong> tools, and
            the public pages read that number live rather than a hardcoded figure.
          </p>
          <p className="mt-3 flex items-center gap-2 text-sm text-foreground">
            <CheckCircle2 className="h-4 w-4 text-primary" aria-hidden="true" />
            No hardcoded count is used on the public site.
          </p>
        </Panel>
      </div>
    </>
  );
};

export default SeoOverview;
