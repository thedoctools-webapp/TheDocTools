// Phase 6 | Keyword watchlist with manual rank notes.
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { PageHeading, Panel, EmptyState } from "../dashUi";

const Keywords = () => {
  const qc = useQueryClient();
  const [keyword, setKeyword] = useState("");
  const [path, setPath] = useState("");

  const { data = [] } = useQuery({
    queryKey: ["seo-keywords"],
    queryFn: async () => {
      const { data } = await supabase
        .from("seo_keyword_watchlist")
        .select("id, keyword, target_path, rank_note")
        .order("created_at", { ascending: false });
      return data ?? [];
    },
  });

  const add = async () => {
    if (!keyword.trim()) return;
    const { error } = await supabase
      .from("seo_keyword_watchlist")
      .insert({ keyword: keyword.trim(), target_path: path.trim() || null });
    if (error) {
      toast.error("Could not add", { description: error.message });
      return;
    }
    setKeyword("");
    setPath("");
    qc.invalidateQueries({ queryKey: ["seo-keywords"] });
  };

  const note = async (id: string, value: string) => {
    await supabase.from("seo_keyword_watchlist").update({ rank_note: value }).eq("id", id);
  };

  const remove = async (id: string) => {
    await supabase.from("seo_keyword_watchlist").delete().eq("id", id);
    qc.invalidateQueries({ queryKey: ["seo-keywords"] });
  };

  return (
    <>
      <PageHeading title="Keyword watchlist" description="Track the phrases that matter." />
      <Panel title="Add a keyword">
        <div className="flex flex-wrap items-end gap-2">
          <Input value={keyword} onChange={(e) => setKeyword(e.target.value)} placeholder="Keyword" aria-label="Keyword" className="max-w-xs" />
          <Input value={path} onChange={(e) => setPath(e.target.value)} placeholder="/target-path" aria-label="Target path" className="max-w-xs" />
          <Button onClick={add}>Add</Button>
        </div>
      </Panel>

      <div className="mt-4">
        {data.length === 0 ? (
          <EmptyState title="No keywords tracked yet" />
        ) : (
          <ul className="divide-y rounded-xl border bg-card">
            {data.map((k) => (
              <li key={k.id} className="flex flex-wrap items-center gap-3 px-4 py-3 text-sm">
                <span className="min-w-[10rem] font-medium text-foreground">{k.keyword}</span>
                <span className="text-xs text-muted-foreground">{k.target_path ?? "-"}</span>
                <Input
                  className="max-w-xs"
                  aria-label={`Rank note for ${k.keyword}`}
                  defaultValue={k.rank_note ?? ""}
                  placeholder="Rank note"
                  onBlur={(e) => note(k.id, e.target.value)}
                />
                <Button
                  variant="ghost"
                  size="icon"
                  className="ml-auto min-h-11 min-w-11"
                  aria-label={`Remove ${k.keyword}`}
                  onClick={() => remove(k.id)}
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

export default Keywords;
