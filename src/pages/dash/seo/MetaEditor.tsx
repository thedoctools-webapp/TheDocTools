// Phase 6 | Spreadsheet-style meta and schema editor with find-and-replace.
// This role edits SEO fields only, never the description body.
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { supabase } from "@/integrations/supabase/client";
import { PageHeading, Panel, EmptyState } from "../dashUi";

interface Row {
  id: string;
  tool_id: string;
  seo_title: string | null;
  seo_meta: string | null;
}

const MetaEditor = () => {
  const qc = useQueryClient();
  const [find, setFind] = useState("");
  const [replace, setReplace] = useState("");
  const [edits, setEdits] = useState<Record<string, Partial<Row>>>({});

  const { data: rows = [] } = useQuery({
    queryKey: ["seo-meta-rows"],
    queryFn: async () => {
      const { data } = await supabase
        .from("tool_content")
        .select("id, tool_id, seo_title, seo_meta")
        .order("updated_at", { ascending: false })
        .limit(200);
      return (data ?? []) as Row[];
    },
  });

  const saveRow = async (id: string) => {
    const patch = edits[id];
    if (!patch) return;
    const { error } = await supabase.from("tool_content").update(patch as never).eq("id", id);
    if (error) {
      toast.error("Could not save", { description: error.message });
      return;
    }
    await supabase.rpc("log_audit", {
      _action: "seo.meta.update",
      _entity_type: "tool_content",
      _entity_id: id,
      _diff: patch as never,
    });
    toast.success("Saved");
    qc.invalidateQueries({ queryKey: ["seo-meta-rows"] });
  };

  const bulkReplace = async () => {
    if (!find) return;
    const targets = rows.filter(
      (r) => r.seo_title?.includes(find) || r.seo_meta?.includes(find),
    );
    for (const r of targets) {
      await supabase
        .from("tool_content")
        .update({
          seo_title: r.seo_title?.split(find).join(replace) ?? null,
          seo_meta: r.seo_meta?.split(find).join(replace) ?? null,
        })
        .eq("id", r.id);
    }
    await supabase.rpc("log_audit", {
      _action: "seo.meta.bulk_replace",
      _entity_type: "tool_content",
      _entity_id: "bulk",
      _diff: { find, replace, rows: targets.length } as never,
    });
    toast.success(`Replaced in ${targets.length} rows`);
    qc.invalidateQueries({ queryKey: ["seo-meta-rows"] });
  };

  return (
    <>
      <PageHeading title="Meta & schema" description="Edit titles and descriptions in bulk." />

      <Panel title="Find and replace">
        <div className="flex flex-wrap items-end gap-2">
          <Input value={find} onChange={(e) => setFind(e.target.value)} placeholder="Find" aria-label="Find text" className="max-w-xs" />
          <Input value={replace} onChange={(e) => setReplace(e.target.value)} placeholder="Replace with" aria-label="Replace with" className="max-w-xs" />
          <Button onClick={bulkReplace} disabled={!find}>
            Replace across rows
          </Button>
        </div>
      </Panel>

      <div className="mt-4">
        {rows.length === 0 ? (
          <EmptyState
            title="No content rows yet"
            hint="Content appears here once an editor saves a tool description."
          />
        ) : (
          <div className="overflow-x-auto rounded-xl border bg-card">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>SEO title</TableHead>
                  <TableHead>Meta description</TableHead>
                  <TableHead className="text-right">Save</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((r) => (
                  <TableRow key={r.id}>
                    <TableCell>
                      <Input
                        aria-label="SEO title"
                        defaultValue={r.seo_title ?? ""}
                        onChange={(e) =>
                          setEdits((d) => ({ ...d, [r.id]: { ...d[r.id], seo_title: e.target.value } }))
                        }
                      />
                    </TableCell>
                    <TableCell>
                      <Input
                        aria-label="Meta description"
                        defaultValue={r.seo_meta ?? ""}
                        onChange={(e) =>
                          setEdits((d) => ({ ...d, [r.id]: { ...d[r.id], seo_meta: e.target.value } }))
                        }
                      />
                    </TableCell>
                    <TableCell className="text-right">
                      <Button size="sm" variant="outline" onClick={() => saveRow(r.id)}>
                        Save
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </div>
    </>
  );
};

export default MetaEditor;
