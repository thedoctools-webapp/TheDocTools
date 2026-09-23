// Phase 5 | Tool Content Library. One row per tool, editable body and how-to.
// SEO fields are shown in the same form but read-only unless the viewer holds
// seo.manage, so responsibilities stay separated without context switching.
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { usePermissions } from "@/hooks/usePermissions";
import { PageHeading, Panel, EmptyState } from "../dashUi";

const STATES = ["draft", "in_review", "published", "archived"];

const ToolContentLibrary = () => {
  const qc = useQueryClient();
  const { user } = useAuth();
  const { can } = usePermissions();
  const canSeo = can("seo.manage");
  const canPublish = can("content.publish");

  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<string | null>(null);
  const [form, setForm] = useState({
    description: "",
    how_to: "",
    seo_title: "",
    seo_meta: "",
    status: "draft",
  });

  const { data: tools = [] } = useQuery({
    queryKey: ["content-tools", search],
    queryFn: async () => {
      let q = supabase
        .from("tools")
        .select("id, slug, name")
        .is("deleted_at", null)
        .order("name")
        .limit(50);
      if (search.trim()) q = q.ilike("name", `%${search.trim()}%`);
      const { data } = await q;
      return data ?? [];
    },
  });

  const loadContent = async (toolId: string) => {
    setSelected(toolId);
    const { data } = await supabase
      .from("tool_content")
      .select("description, how_to_steps, seo_title, seo_meta, status")
      .eq("tool_id", toolId)
      .eq("locale", "en")
      .maybeSingle();
    setForm({
      description: data?.description ?? "",
      how_to: Array.isArray(data?.how_to_steps) ? (data!.how_to_steps as string[]).join("\n") : "",
      seo_title: data?.seo_title ?? "",
      seo_meta: data?.seo_meta ?? "",
      status: data?.status ?? "draft",
    });
  };

  const save = async (nextStatus?: string) => {
    if (!selected) return;
    const status = nextStatus ?? form.status;
    const payload = {
      tool_id: selected,
      locale: "en",
      description: form.description,
      how_to_steps: form.how_to.split("\n").filter(Boolean) as unknown as never,
      status,
      updated_by: user?.id ?? null,
      updated_at: new Date().toISOString(),
      published_at: status === "published" ? new Date().toISOString() : null,
      ...(canSeo ? { seo_title: form.seo_title, seo_meta: form.seo_meta } : {}),
    };
    const { error } = await supabase
      .from("tool_content")
      .upsert(payload as never, { onConflict: "tool_id,locale" });
    if (error) {
      toast.error("Could not save", { description: error.message });
      return;
    }
    await supabase.rpc("log_audit", {
      _action: `content.tool.${status}`,
      _entity_type: "tool_content",
      _entity_id: selected,
      _diff: { status } as never,
    });
    setForm((f) => ({ ...f, status }));
    toast.success(`Saved as ${status.replace("_", " ")}`);
    qc.invalidateQueries({ queryKey: ["content-queue"] });
  };

  return (
    <>
      <PageHeading title="Tool content" description="Description, how-to steps and FAQ per tool." />
      <div className="grid gap-4 lg:grid-cols-[18rem_1fr]">
        <Panel title="Tools">
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search tools"
            aria-label="Search tools"
            className="mb-3"
          />
          <ul className="max-h-[28rem] space-y-1 overflow-auto text-sm">
            {tools.map((t) => (
              <li key={t.id}>
                <button
                  type="button"
                  onClick={() => loadContent(t.id)}
                  className={`w-full truncate rounded-md px-2 py-2 text-left hover:bg-accent ${
                    selected === t.id ? "bg-accent font-medium text-foreground" : "text-muted-foreground"
                  }`}
                >
                  {t.name ?? t.slug}
                </button>
              </li>
            ))}
          </ul>
        </Panel>

        <Panel title="Editor">
          {!selected ? (
            <EmptyState title="Pick a tool" hint="Choose a tool on the left to edit its content." />
          ) : (
            <div className="space-y-4">
              <div>
                <Label htmlFor="c-desc">Description</Label>
                <Textarea
                  id="c-desc"
                  rows={5}
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                />
              </div>
              <div>
                <Label htmlFor="c-how">How-to steps (one per line)</Label>
                <Textarea
                  id="c-how"
                  rows={5}
                  value={form.how_to}
                  onChange={(e) => setForm({ ...form, how_to: e.target.value })}
                />
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <Label htmlFor="c-title">SEO title {canSeo ? "" : "(read-only)"}</Label>
                  <Input
                    id="c-title"
                    readOnly={!canSeo}
                    value={form.seo_title}
                    onChange={(e) => setForm({ ...form, seo_title: e.target.value })}
                  />
                </div>
                <div>
                  <Label htmlFor="c-meta">Meta description {canSeo ? "" : "(read-only)"}</Label>
                  <Input
                    id="c-meta"
                    readOnly={!canSeo}
                    value={form.seo_meta}
                    onChange={(e) => setForm({ ...form, seo_meta: e.target.value })}
                  />
                </div>
              </div>
              <div className="flex flex-wrap items-end gap-2">
                <div>
                  <Label htmlFor="c-status">Status</Label>
                  <Select value={form.status} onValueChange={(v) => setForm({ ...form, status: v })}>
                    <SelectTrigger id="c-status" className="w-40">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {STATES.map((s) => (
                        <SelectItem key={s} value={s} disabled={s === "published" && !canPublish}>
                          {s.replace("_", " ")}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <Button onClick={() => save()}>Save</Button>
                <Button variant="outline" onClick={() => save("in_review")}>
                  Send for review
                </Button>
                {canPublish && (
                  <Button variant="outline" onClick={() => save("published")}>
                    Publish
                  </Button>
                )}
              </div>
            </div>
          )}
        </Panel>
      </div>
    </>
  );
};

export default ToolContentLibrary;
