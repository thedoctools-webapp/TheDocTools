// Phase 4 | Feature flags for gradual rollouts. Every toggle is audited.
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Switch } from "@/components/ui/switch";
import { supabase } from "@/integrations/supabase/client";
import { PageHeading, EmptyState } from "../dashUi";

const AdminFlags = () => {
  const qc = useQueryClient();

  const { data = [] } = useQuery({
    queryKey: ["admin-flags"],
    queryFn: async () => {
      const { data } = await supabase
        .from("feature_flags")
        .select("id, slug, description, is_enabled, rollout_percentage")
        .is("deleted_at", null)
        .order("slug");
      return data ?? [];
    },
  });

  const toggle = async (id: string, slug: string, value: boolean) => {
    const { error } = await supabase.from("feature_flags").update({ is_enabled: value }).eq("id", id);
    if (error) {
      toast.error("Could not change the flag", { description: error.message });
      return;
    }
    await supabase.rpc("log_audit", {
      _action: "admin.flag.toggle",
      _entity_type: "feature_flag",
      _entity_id: id,
      _diff: { slug, is_enabled: value } as never,
    });
    toast.success(`${slug} ${value ? "enabled" : "disabled"}`);
    qc.invalidateQueries({ queryKey: ["admin-flags"] });
  };

  return (
    <>
      <PageHeading title="Feature flags" description="Turn capabilities on gradually." />
      {data.length === 0 ? (
        <EmptyState title="No flags defined yet" />
      ) : (
        <ul className="divide-y rounded-xl border bg-card">
          {data.map((f) => (
            <li key={f.id} className="flex items-center justify-between gap-4 px-4 py-3">
              <div className="min-w-0">
                <p className="truncate font-medium text-foreground">{f.slug}</p>
                {f.description && (
                  <p className="truncate text-xs text-muted-foreground">{f.description}</p>
                )}
              </div>
              <Switch
                checked={!!f.is_enabled}
                aria-label={`Toggle ${f.slug}`}
                onCheckedChange={(v) => toggle(f.id, f.slug, v)}
              />
            </li>
          ))}
        </ul>
      )}
    </>
  );
};

export default AdminFlags;
