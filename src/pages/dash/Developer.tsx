// Real developer portal: your API keys with usage, plus key creation and
// revocation. The full key is shown once at creation and never stored in clear.
import WebhookDeliveries from "@/components/dash/WebhookDeliveries";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { KeyRound, Copy, Ban } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/use-toast";
import { PageHeading, Panel, EmptyState } from "./dashUi";

const sha256 = async (text: string) => {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
};

const Developer = () => {
  const { user } = useAuth();
  const { toast } = useToast();
  const qc = useQueryClient();
  const [name, setName] = useState("");
  const [issued, setIssued] = useState<string | null>(null);

  const { data: keys = [], isLoading } = useQuery({
    queryKey: ["dash-api-keys", user?.id],
    queryFn: async () => {
      const { data } = await supabase
        .from("api_keys")
        .select("id, name, prefix, scopes, rate_limit_per_min, last_used_at, revoked_at, created_at")
        .eq("user_id", user!.id)
        .order("created_at", { ascending: false });
      return data ?? [];
    },
    enabled: !!user?.id,
  });

  const create = useMutation({
    mutationFn: async () => {
      const label = name.trim();
      if (!label) throw new Error("Give the key a name first.");
      const raw = crypto.randomUUID().replace(/-/g, "") + crypto.randomUUID().replace(/-/g, "");
      const prefix = `dt_${raw.slice(0, 8)}`;
      const full = `${prefix}_${raw.slice(8)}`;
      const { error } = await supabase.from("api_keys").insert({
        user_id: user!.id,
        name: label,
        prefix,
        key_hash: await sha256(full),
      });
      if (error) throw error;
      return full;
    },
    onSuccess: (full) => {
      setIssued(full);
      setName("");
      qc.invalidateQueries({ queryKey: ["dash-api-keys", user?.id] });
    },
    onError: (e: Error) =>
      toast({ title: "Could not create the key", description: e.message, variant: "destructive" }),
  });

  const revoke = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from("api_keys")
        .update({ revoked_at: new Date().toISOString() })
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["dash-api-keys", user?.id] });
      toast({ title: "Key revoked" });
    },
  });

  return (
    <>
      <PageHeading title="Developer portal" description="API keys, usage and limits for your account." />

      <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
        <Panel title="Your keys">
          {isLoading ? (
            <p className="text-sm text-muted-foreground">Loading keys…</p>
          ) : keys.length === 0 ? (
            <EmptyState title="No keys yet" hint="Create one to start calling the API." />
          ) : (
            <ul className="divide-y">
              {keys.map((k) => (
                <li key={k.id} className="flex flex-wrap items-center gap-3 py-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="truncate font-medium text-foreground">{k.name}</span>
                      <code className="rounded bg-muted px-1.5 py-0.5 text-xs">{k.prefix}…</code>
                      {k.revoked_at && <Badge variant="destructive">Revoked</Badge>}
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {k.rate_limit_per_min ?? 60}/min ·{" "}
                      {k.last_used_at
                        ? `last used ${new Date(k.last_used_at).toLocaleDateString()}`
                        : "never used"}
                    </p>
                  </div>
                  {!k.revoked_at && (
                    <Button size="sm" variant="ghost" onClick={() => revoke.mutate(k.id)}>
                      <Ban className="mr-1 h-4 w-4" aria-hidden="true" /> Revoke
                    </Button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel title="Create a key">
          <label className="text-xs font-medium text-muted-foreground" htmlFor="key-name">
            Key name
          </label>
          <Input
            id="key-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Production server"
            className="mt-1"
          />
          <Button
            className="mt-3 w-full"
            onClick={() => create.mutate()}
            disabled={create.isPending || !user}
          >
            <KeyRound className="mr-2 h-4 w-4" aria-hidden="true" /> Create key
          </Button>

          {issued && (
            <div className="mt-4 rounded-lg border bg-muted/40 p-3">
              <p className="text-xs font-medium text-foreground">
                Copy this now | it is not shown again.
              </p>
              <code className="mt-2 block break-all text-xs">{issued}</code>
              <Button
                size="sm"
                variant="outline"
                className="mt-2 w-full"
                onClick={() => {
                  navigator.clipboard.writeText(issued);
                  toast({ title: "Key copied" });
                }}
              >
                <Copy className="mr-2 h-4 w-4" aria-hidden="true" /> Copy
              </Button>
            </div>
          )}

          <p className="mt-4 text-xs text-muted-foreground">
            Only the hash is stored. A lost key cannot be recovered | revoke it and create another.
          </p>
        </Panel>
      </div>
      <WebhookDeliveries />
    </>
  );
};

export default Developer;
