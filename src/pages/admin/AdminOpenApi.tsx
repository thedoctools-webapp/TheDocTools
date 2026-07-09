import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";

export default function AdminOpenApi() {
  const [spec, setSpec] = useState<string>("{}");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    (async () => {
      const { data } = await (supabase as any)
        .from("openapi_specs")
        .select("spec")
        .eq("status", "published")
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (data?.spec) setSpec(JSON.stringify(data.spec, null, 2));
      setLoading(false);
    })();
  }, []);

  async function publish() {
    setSaving(true);
    try {
      const parsed = JSON.parse(spec);
      const { error } = await (supabase as any).from("openapi_specs").insert({
        spec: parsed,
        status: "published",
        version: parsed?.info?.version ?? "1.0.0",
      });
      if (error) throw error;
      toast.success("Spec published");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Invalid JSON");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="container py-8 max-w-5xl">
      <h1 className="text-3xl font-bold mb-6">OpenAPI Spec</h1>
      <Card>
        <CardHeader>
          <CardTitle>Published spec (served at /openapi.json)</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <Textarea
            value={spec}
            onChange={(e) => setSpec(e.target.value)}
            className="font-mono text-xs min-h-[500px]"
            disabled={loading}
          />
          <Button onClick={publish} disabled={saving || loading}>
            {saving ? "Publishing..." : "Publish new version"}
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
