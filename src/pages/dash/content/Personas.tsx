// Phase 5 | Personas & tool sets. Assign tools to the audience tabs.
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { PageHeading, Panel, EmptyState, prettySlug } from "../dashUi";

const Personas = () => {
  const qc = useQueryClient();
  const [active, setActive] = useState<string | null>(null);
  const [slug, setSlug] = useState("");

  const { data: personas = [] } = useQuery({
    queryKey: ["personas"],
    queryFn: async () => {
      const { data } = await supabase
        .from("personas")
        .select("id, name, slug")
        .order("sort_order");
      return data ?? [];
    },
  });

  const personaId = active ?? personas[0]?.id ?? null;

  const { data: assigned = [] } = useQuery({
    queryKey: ["persona-tools", personaId],
    queryFn: async () => {
      const { data } = await supabase
        .from("persona_tools")
        .select("tool_slug, sort_order")
        .eq("persona_id", personaId!)
        .order("sort_order");
      return data ?? [];
    },
    enabled: !!personaId,
  });

  const add = async () => {
    if (!personaId || !slug.trim()) return;
    const { error } = await supabase.from("persona_tools").insert({
      persona_id: personaId,
      tool_slug: slug.trim(),
      sort_order: assigned.length,
    });
    if (error) {
      toast.error("Could not add the tool", { description: error.message });
      return;
    }
    await supabase.rpc("log_audit", {
      _action: "content.persona.add_tool",
      _entity_type: "persona",
      _entity_id: personaId,
      _diff: { tool_slug: slug.trim() } as never,
    });
    setSlug("");
    qc.invalidateQueries({ queryKey: ["persona-tools", personaId] });
  };

  const remove = async (toolSlug: string) => {
    await supabase
      .from("persona_tools")
      .delete()
      .eq("persona_id", personaId!)
      .eq("tool_slug", toolSlug);
    qc.invalidateQueries({ queryKey: ["persona-tools", personaId] });
  };

  return (
    <>
      <PageHeading title="Personas & tool sets" description="What each audience sees first." />
      <div className="mb-4 flex flex-wrap gap-2">
        {personas.map((p) => (
          <Button
            key={p.id}
            size="sm"
            variant={p.id === personaId ? "default" : "outline"}
            onClick={() => setActive(p.id)}
          >
            {p.name}
          </Button>
        ))}
      </div>

      <Panel title="Assigned tools">
        <div className="mb-4 flex flex-wrap gap-2">
          <Input
            value={slug}
            onChange={(e) => setSlug(e.target.value)}
            placeholder="tool-slug"
            aria-label="Tool slug to assign"
            className="max-w-xs"
          />
          <Button onClick={add}>
            <Plus className="mr-1 h-4 w-4" aria-hidden="true" />
            Add
          </Button>
        </div>
        {assigned.length === 0 ? (
          <EmptyState title="No tools assigned yet" />
        ) : (
          <ul className="flex flex-wrap gap-2">
            {assigned.map((a) => (
              <li
                key={a.tool_slug}
                className="flex items-center gap-2 rounded-full border bg-card px-3 py-1.5 text-sm"
              >
                {prettySlug(a.tool_slug)}
                <button
                  type="button"
                  onClick={() => remove(a.tool_slug)}
                  aria-label={`Remove ${a.tool_slug}`}
                  className="text-muted-foreground hover:text-foreground"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </>
  );
};

export default Personas;
