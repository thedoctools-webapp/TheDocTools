// Phase 6 | Redirect map (301/302) from old paths to new ones.
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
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
import { readAllRows } from "@/lib/accountExport";
import { PageHeading, Panel, EmptyState } from "../dashUi";

const Redirects = () => {
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [code, setCode] = useState("301");

  const { data = [] } = useQuery({
    queryKey: ["seo-redirects"],
    queryFn: async () => {
      return readAllRows<any>("stored redirects", (lo, hi) => supabase
        .from("seo_redirects").select("id, source_path, target_path, status_code, is_active")
        .order("created_at", { ascending: false }).order("id").range(lo, hi));
    },
  });

  return (
    <>
      <PageHeading title="Redirects" description="Stored redirect proposals are not connected to the public site. Existing code-defined forwarding remains active." />
      <Panel title="Stored redirect proposals">
        <p className="mb-4 text-sm text-muted-foreground">Editing is disabled until a reviewed forwarding path is connected. The current host does not return real 301 or 302 responses.</p>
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
          <Button disabled>Add (not connected)</Button>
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
                  disabled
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
