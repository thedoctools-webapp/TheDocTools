import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { readAllRows } from "@/lib/accountExport";
import { validateMetadataOverride, type MetadataOverride } from "@/seo/metadataValidation";
import { PageHeading, Panel, EmptyState } from "../dashUi";

interface Row extends MetadataOverride { id: string }
export default function MetaEditor() {
  const qc = useQueryClient();
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(0);
  const [edits, setEdits] = useState<Record<string, Row>>({});
  const query = useQuery({ queryKey: ["seo.metadata.active-source"], queryFn: () => readAllRows<Row>("metadata overrides", (lo, hi) =>
    supabase.from("seo_metadata").select("id,path,title,description,canonical_url,robots,og_image,is_active").order("id").range(lo, hi)) });
  const save = useMutation({ mutationFn: async (row: Row) => {
    const errors = validateMetadataOverride(row);
    if (errors.length) throw new Error(errors.join(" "));
    const { id, ...patch } = row;
    const { error } = await supabase.from("seo_metadata").update(patch).eq("id", id);
    if (error) throw error;
    const audit = await supabase.rpc("log_audit", { _action: "seo.meta.update", _entity_type: "seo_metadata", _entity_id: id, _diff: patch as never });
    if (audit.error) throw new Error("The metadata was saved, but its audit entry failed. Review the audit log before publishing.");
  }, onSuccess: () => { toast.success("Metadata saved"); qc.invalidateQueries({ queryKey: ["seo.metadata.active-source"] }); },
    onError: (e) => toast.error(e.message) });
  const rows = (query.data ?? []).filter((r) => r.path.includes(search.toLowerCase()));
  return <>
    <PageHeading title="Meta & schema" description="Public pages use code-defined metadata with active seo_metadata overrides. Structured-data overrides are not connected." />
    <Panel title="Metadata overrides">
      <p className="mb-4 text-sm text-muted-foreground">Changes here affect the published app's client metadata. Static HTML needs a new approved publish. No bulk replacements or automatic content changes.</p>
      <Input aria-label="Search metadata paths" placeholder="Search paths" value={search} onChange={(e) => { setSearch(e.target.value); setPage(0); }} />
      {query.isLoading ? <p role="status" className="mt-4">Loading metadata...</p> : query.error ? <p role="alert" className="mt-4 text-destructive">Metadata could not be loaded.</p> : !rows.length ? <div className="mt-4"><EmptyState title="No metadata overrides" hint="Code-defined page titles and descriptions remain in use." /></div> :
        <div className="mt-4 space-y-6">{rows.slice(page * 25, (page + 1) * 25).map((original) => {
          const row = edits[original.id] ?? original;
          const field = (key: "title" | "description" | "canonical_url" | "og_image" | "robots", label: string) => <label className="block text-sm">{label}<Input value={row[key] ?? ""} onChange={(e) => setEdits((v) => ({ ...v, [row.id]: { ...row, [key]: e.target.value || (key === "robots" ? "index,follow" : null) } }))} aria-label={`${label} for ${row.path}`} />{(key === "title" || key === "description") && <span className="text-xs text-muted-foreground">{row[key]?.length ?? 0} characters | informational only</span>}</label>;
          return <section key={row.id} className="rounded-xl border p-4"><h2 className="mb-3 break-all font-mono text-sm">{row.path}</h2><div className="grid gap-3 md:grid-cols-2">{field("title", "SEO title")}{field("description", "Meta description")}{field("canonical_url", "Canonical URL")}{field("og_image", "Social image")}{field("robots", "Robots directives")}</div><div className="my-4 rounded-lg bg-muted p-3"><p className="font-medium">{row.title ?? "Page title"}</p><p className="break-all text-xs">{row.canonical_url ?? row.path}</p><p className="mt-1 text-sm">{row.description ?? "Page description"}</p></div><Button disabled={save.isPending || !edits[row.id]} onClick={() => save.mutate(row)}>Save {row.path}</Button></section>;
        })}</div>}
      {rows.length > 25 && <div className="mt-4 flex flex-wrap items-center gap-3"><Button variant="outline" disabled={page === 0} onClick={() => setPage(page - 1)}>Previous metadata page</Button><span className="text-sm">Page {page + 1} of {Math.ceil(rows.length / 25)}</span><Button variant="outline" disabled={(page + 1) * 25 >= rows.length} onClick={() => setPage(page + 1)}>Next metadata page</Button></div>}
    </Panel>
  </>;
}
