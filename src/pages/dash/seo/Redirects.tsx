// Phase 6 | Redirect map (301/302) from old paths to new ones.
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { PageHeading, Panel, EmptyState } from "../dashUi";

const Redirects = () => {
  const qc = useQueryClient();
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [code, setCode] = useState("301");

  const { data = [] } = useQuery({
    queryKey: ["seo-redirects"],
    queryFn: async () => {
      const { data } = await supabase
        .from("seo_redirects")
        .select("id, source_path, target_path, status_code, is_active")
        .order("created_at", { ascending: false });
      return data ?? [];
    },
  });

  const add = async () => {
    if (!from.trim() || !to.trim()) return;
    const { error } = await supabase.from("seo_redirects").insert({
      source_path: from.trim(),
      target_path: to.trim(),
      status_code: Number(code),
    });
    if (error) {
      toast.error("Could not add the redirect", { description: error.message });
      return;
    }
    await supabase.rpc("log_audit", {
      _action: "seo.redirect.create",
      _entity_type: "seo_redirect",
      _entity_id: from.trim(),
      _diff: { from: from.trim(), to: to.trim(), code } as never,
    });
    setFrom("");
    setTo("");
    toast.success("Redirect added");
    qc.invalidateQueries({ queryKey: ["seo-redirects"] });
  };

  const remove = async (id: string) => {
    await supabase.from("seo_redirects").delete().eq("id", id);
    qc.invalidateQueries({ queryKey: ["seo-redirects"] });
  };

  return (
    <>
      <PageHeading title="Redirects" description="Keep old links working after a rename." />
      <Panel title="Add a redirect">
        <div className="flex flex-wrap items-end gap-2">
          <Input value={from} onChange={(e) => setFrom(e.target.value)} placeholder="/old-path" aria-label="From path" className="max-w-xs" />
          <Input value={to} onChange={(e) => setTo(e.target.value)} placeholder="/new-path" aria-label="To path" className="max-w-xs" />
          <Select value={code} onValueChange={setCode}>
            <SelectTrigger className="w-28" aria-label="Status code">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="301">301</SelectItem>
              <SelectItem value="302">302</SelectItem>
            </SelectContent>
          </Select>
          <Button onClick={add}>Add</Button>
        </div>
      </Panel>

      <div className="mt-4">
        {data.length === 0 ? (
          <EmptyState title="No redirects yet" />
        ) : (
          <ul className="divide-y rounded-xl border bg-card">
            {data.map((r) => (
              <li key={r.id} className="flex items-center justify-between gap-3 px-4 py-3 text-sm">
                <span className="min-w-0 truncate">
                  <code className="text-foreground">{r.source_path}</code>
                  <span className="mx-2 text-muted-foreground">to</span>
                  <code className="text-foreground">{r.target_path}</code>
                  <span className="ml-2 text-xs text-muted-foreground">{r.status_code}</span>
                </span>
                <Button
                  variant="ghost"
                  size="icon"
                  className="min-h-11 min-w-11"
                  aria-label={`Delete redirect from ${r.source_path}`}
                  onClick={() => remove(r.id)}
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                </Button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  );
};

export default Redirects;
