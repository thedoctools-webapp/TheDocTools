// Phase 4 | Site settings stored as data so copy changes need no deploy.
import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { supabase } from "@/integrations/supabase/client";
import { PageHeading, Panel } from "../dashUi";

const AdminSettings = () => {
  const qc = useQueryClient();
  const [siteName, setSiteName] = useState("");
  const [supportEmail, setSupportEmail] = useState("");
  const [maintenance, setMaintenance] = useState(false);

  const { data } = useQuery({
    queryKey: ["site-settings"],
    queryFn: async () => {
      const { data } = await supabase.from("site_settings").select("key, value");
      return data ?? [];
    },
  });

  useEffect(() => {
    if (!data) return;
    const get = (k: string) => data.find((r) => r.key === k)?.value;
    setSiteName(String(get("site_name") ?? "DocTools").replace(/^"|"$/g, ""));
    setSupportEmail(String(get("support_email") ?? "").replace(/^"|"$/g, ""));
    setMaintenance(get("maintenance_mode") === true);
  }, [data]);

  const save = async () => {
    const rows = [
      { key: "site_name", value: siteName as unknown as never, is_public: true },
      { key: "support_email", value: supportEmail as unknown as never, is_public: true },
      { key: "maintenance_mode", value: maintenance as unknown as never, is_public: true },
    ];
    const { error } = await supabase.from("site_settings").upsert(rows, { onConflict: "key" });
    if (error) {
      toast.error("Could not save settings", { description: error.message });
      return;
    }
    await supabase.rpc("log_audit", {
      _action: "admin.settings.update",
      _entity_type: "site_settings",
      _entity_id: "site",
      _diff: { site_name: siteName, support_email: supportEmail, maintenance_mode: maintenance } as never,
    });
    toast.success("Settings saved");
    qc.invalidateQueries({ queryKey: ["site-settings"] });
  };

  return (
    <>
      <PageHeading title="Settings" description="Public site details and maintenance mode." />
      <Panel title="Site">
        <div className="max-w-lg space-y-4">
          <div>
            <Label htmlFor="site-name">Site name</Label>
            <Input id="site-name" value={siteName} onChange={(e) => setSiteName(e.target.value)} />
          </div>
          <div>
            <Label htmlFor="support-email">Support email</Label>
            <Input
              id="support-email"
              type="email"
              value={supportEmail}
              onChange={(e) => setSupportEmail(e.target.value)}
            />
          </div>
          <div className="flex items-center justify-between rounded-lg border p-3">
            <Label htmlFor="maintenance">Maintenance mode</Label>
            <Switch id="maintenance" checked={maintenance} onCheckedChange={setMaintenance} />
          </div>
          <Button onClick={save}>Save settings</Button>
        </div>
      </Panel>
    </>
  );
};

export default AdminSettings;
