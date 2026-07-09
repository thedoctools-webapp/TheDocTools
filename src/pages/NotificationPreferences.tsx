// User notification preferences (P24).
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import SEOHead from "@/components/SEOHead";

interface Prefs {
  email_enabled: boolean;
  push_enabled: boolean;
  marketing_enabled: boolean;
  digest_frequency: string;
}

const DEFAULT: Prefs = { email_enabled: true, push_enabled: true, marketing_enabled: false, digest_frequency: "weekly" };

export default function NotificationPreferences() {
  const [prefs, setPrefs] = useState<Prefs>(DEFAULT);
  const [uid, setUid] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    (async () => {
      const { data: sess } = await supabase.auth.getSession();
      const id = sess.session?.user.id ?? null;
      setUid(id);
      if (!id) return;
      const { data } = await supabase.from("notification_preferences").select("*").eq("user_id", id).maybeSingle();
      if (data) setPrefs({
        email_enabled: data.email_enabled,
        push_enabled: data.push_enabled,
        marketing_enabled: data.marketing_enabled,
        digest_frequency: data.digest_frequency,
      });
    })();
  }, []);

  const save = async () => {
    if (!uid) return;
    setSaving(true);
    const { error } = await supabase
      .from("notification_preferences")
      .upsert({ user_id: uid, ...prefs } as never);
    setSaving(false);
    if (error) toast.error(error.message);
    else toast.success("Preferences saved");
  };

  return (
    <div className="container max-w-2xl py-8">
      <SEOHead title="Notification Preferences | DocTools" description="Manage notification channels" />
      <h1 className="text-3xl font-bold mb-6">Notifications</h1>
      <Card className="p-6 space-y-4">
        <div className="flex items-center justify-between">
          <div><Label className="text-base">Email notifications</Label><p className="text-sm text-muted-foreground">Product updates, mentions, run alerts</p></div>
          <Switch checked={prefs.email_enabled} onCheckedChange={(v) => setPrefs({ ...prefs, email_enabled: v })} />
        </div>
        <div className="flex items-center justify-between">
          <div><Label className="text-base">In-app notifications</Label><p className="text-sm text-muted-foreground">Real-time alerts in the bell menu</p></div>
          <Switch checked={prefs.push_enabled} onCheckedChange={(v) => setPrefs({ ...prefs, push_enabled: v })} />
        </div>
        <div className="flex items-center justify-between">
          <div><Label className="text-base">Marketing</Label><p className="text-sm text-muted-foreground">New tools, tips, occasional promos</p></div>
          <Switch checked={prefs.marketing_enabled} onCheckedChange={(v) => setPrefs({ ...prefs, marketing_enabled: v })} />
        </div>
        <div>
          <Label>Digest frequency</Label>
          <select
            className="w-full h-10 rounded-md border border-input bg-background px-3 text-sm mt-1"
            value={prefs.digest_frequency}
            onChange={(e) => setPrefs({ ...prefs, digest_frequency: e.target.value })}
          >
            <option value="daily">Daily</option>
            <option value="weekly">Weekly</option>
            <option value="monthly">Monthly</option>
            <option value="never">Never</option>
          </select>
        </div>
        <Button onClick={save} disabled={saving || !uid}>Save</Button>
      </Card>
    </div>
  );
}
