// Phase 4b: One-click seed/sync of the static catalog into the CMS tables.
// Also toggles the `cms.tools.readFromDb` flag so read-path hooks switch over.
import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { syncCatalogToCms, type SyncReport } from "@/lib/cmsSync";
import { supabase } from "@/integrations/supabase/client";
import { useFeatureFlags } from "@/hooks/useFeatureFlags";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Loader2 } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";

export default function CatalogSyncCard() {
  const [running, setRunning] = useState(false);
  const [report, setReport] = useState<SyncReport | null>(null);
  const { isEnabled } = useFeatureFlags();
  const queryClient = useQueryClient();
  const readFromDb = isEnabled("cms.tools.readFromDb");
  const [flipping, setFlipping] = useState(false);

  async function handleSync() {
    setRunning(true);
    setReport(null);
    try {
      const r = await syncCatalogToCms();
      setReport(r);
      if (r.errors.length === 0) {
        toast.success(`Synced ${r.categoriesUpserted} categories, ${r.toolsUpserted} tools`);
      } else {
        toast.error(`Sync completed with ${r.errors.length} error(s)`);
      }
    } catch (e: any) {
      toast.error(e?.message ?? "Sync failed");
    } finally {
      setRunning(false);
    }
  }

  async function toggleReadFromDb(next: boolean) {
    setFlipping(true);
    try {
      const { error } = await supabase
        .from("feature_flags")
        .update({ is_enabled: next })
        .eq("slug", "cms.tools.readFromDb");
      if (error) throw error;
      await queryClient.invalidateQueries({ queryKey: ["feature-flags"] });
      toast.success(next ? "Reading catalog from CMS" : "Reading catalog from static file");
    } catch (e: any) {
      toast.error(e?.message ?? "Failed to update flag");
    } finally {
      setFlipping(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Catalog sync</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <p className="text-sm text-muted-foreground">
          Seed the CMS tables from the built-in catalog. Idempotent | safe to re-run.
          Upserts by slug and preserves manual edits on other columns.
        </p>
        <div className="flex flex-wrap items-center gap-3">
          <Button onClick={handleSync} disabled={running}>
            {running && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            {running ? "Syncing..." : "Sync static catalog to CMS"}
          </Button>
          <div className="flex items-center gap-2 rounded-md border px-3 py-2">
            <Switch
              id="cms-read-toggle"
              checked={readFromDb}
              onCheckedChange={toggleReadFromDb}
              disabled={flipping}
            />
            <Label htmlFor="cms-read-toggle" className="text-sm">
              Serve catalog from CMS
            </Label>
          </div>
        </div>
        {report && (
          <div className="rounded-md border bg-muted/30 p-3 text-sm">
            <div>Categories upserted: <b>{report.categoriesUpserted}</b></div>
            <div>Tools upserted: <b>{report.toolsUpserted}</b></div>
            {report.errors.length > 0 && (
              <details className="mt-2">
                <summary className="cursor-pointer text-destructive">
                  {report.errors.length} error(s)
                </summary>
                <ul className="mt-1 list-disc pl-5 text-xs">
                  {report.errors.map((e, i) => <li key={i}>{e}</li>)}
                </ul>
              </details>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
