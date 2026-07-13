import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";

type Flag = {
  id: string;
  slug: string;
  description: string | null;
  is_enabled: boolean;
  rollout_percentage: number | null;
  updated_at: string;
};

function useFlags() {
  return useQuery({
    queryKey: ["admin", "feature-flags"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("feature_flags")
        .select("id, slug, description, is_enabled, rollout_percentage, updated_at")
        .is("deleted_at", null)
        .order("slug");
      if (error) throw error;
      return (data ?? []) as Flag[];
    },
  });
}

export default function FeatureFlagsAdmin() {
  const qc = useQueryClient();
  const { data, isLoading } = useFlags();
  const [newSlug, setNewSlug] = useState("");
  const [newDesc, setNewDesc] = useState("");

  const update = useMutation({
    mutationFn: async (patch: Partial<Flag> & { id: string }) => {
      const { id, ...rest } = patch;
      const { error } = await supabase
        .from("feature_flags")
        .update({ ...rest, updated_at: new Date().toISOString() })
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin", "feature-flags"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const create = useMutation({
    mutationFn: async () => {
      const slug = newSlug.trim().toLowerCase().replace(/[^a-z0-9_-]/g, "-");
      if (!slug) throw new Error("Slug required");
      const { error } = await supabase.from("feature_flags").insert({
        slug,
        description: newDesc.trim() || null,
        is_enabled: false,
        rollout_percentage: 0,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Flag created");
      setNewSlug("");
      setNewDesc("");
      qc.invalidateQueries({ queryKey: ["admin", "feature-flags"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <main className="container mx-auto px-4 py-10 max-w-4xl">
      <header className="mb-8">
        <h1 className="text-3xl font-bold tracking-tight mb-2">Feature Flags</h1>
        <p className="text-muted-foreground">Toggle features and control rollout percentages.</p>
      </header>

      <Card className="mb-6">
        <CardHeader>
          <CardTitle className="text-lg">Create flag</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <Label htmlFor="slug">Slug</Label>
              <Input id="slug" placeholder="new-feature" value={newSlug} onChange={(e) => setNewSlug(e.target.value)} />
            </div>
            <div>
              <Label htmlFor="desc">Description</Label>
              <Input id="desc" placeholder="Optional" value={newDesc} onChange={(e) => setNewDesc(e.target.value)} />
            </div>
          </div>
          <Button onClick={() => create.mutate()} disabled={create.isPending || !newSlug.trim()}>
            Create flag
          </Button>
        </CardContent>
      </Card>

      {isLoading ? (
        <div className="space-y-3">
          {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-24 w-full" />)}
        </div>
      ) : (
        <div className="space-y-3">
          {(data ?? []).map((f) => (
            <Card key={f.id}>
              <CardHeader>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <CardTitle className="text-base font-mono">{f.slug}</CardTitle>
                    {f.description && <CardDescription className="mt-1">{f.description}</CardDescription>}
                  </div>
                  <Badge variant={f.is_enabled ? "default" : "secondary"}>
                    {f.is_enabled ? "on" : "off"}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent className="flex flex-wrap items-center gap-4">
                <div className="flex items-center gap-2">
                  <Switch
                    checked={f.is_enabled}
                    onCheckedChange={(v) => update.mutate({ id: f.id, is_enabled: v })}
                  />
                  <span className="text-sm">Enabled</span>
                </div>
                <div className="flex items-center gap-2">
                  <Label htmlFor={`r-${f.id}`} className="text-sm">Rollout %</Label>
                  <Input
                    id={`r-${f.id}`}
                    type="number"
                    min={0}
                    max={100}
                    className="w-24"
                    defaultValue={f.rollout_percentage ?? 100}
                    onBlur={(e) => {
                      const v = Math.max(0, Math.min(100, parseInt(e.target.value || "0", 10)));
                      if (v !== f.rollout_percentage) update.mutate({ id: f.id, rollout_percentage: v });
                    }}
                  />
                </div>
              </CardContent>
            </Card>
          ))}
          {data && data.length === 0 && (
            <div className="text-center py-12 text-muted-foreground">No flags yet.</div>
          )}
        </div>
      )}
    </main>
  );
}
