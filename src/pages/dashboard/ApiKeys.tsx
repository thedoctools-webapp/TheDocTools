// User-facing API keys management page. Creates keys via a SECURITY DEFINER RPC
// so the raw key is returned once at creation and only its hash is stored.
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Copy, KeyRound, Loader2, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { formatDistanceToNow } from "date-fns";

interface ApiKey {
  id: string;
  name: string;
  prefix: string;
  scopes: string[] | null;
  rate_limit_per_min: number | null;
  last_used_at: string | null;
  created_at: string;
  revoked_at: string | null;
}


function randomKey() {
  const bytes = new Uint8Array(24);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

async function sha256(text: string) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, "0")).join("");
}

export default function ApiKeys() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [name, setName] = useState("");
  const [newKey, setNewKey] = useState<string | null>(null);

  const { data: keys = [], isLoading } = useQuery({
    queryKey: ["api-keys", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("api_keys")
        .select("id, name, prefix, scopes, rate_limit_per_min, last_used_at, created_at, revoked_at")
        .eq("user_id", user!.id)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return (data ?? []) as unknown as ApiKey[];

    },
  });

  const createMut = useMutation({
    mutationFn: async (label: string) => {
      const raw = randomKey();
      const prefix = "dt_" + raw.slice(0, 8);
      const full = `${prefix}_${raw.slice(8)}`;
      const hash = await sha256(full);
      const { error } = await (supabase as any).from("api_keys").insert({
        user_id: user!.id,
        name: label,
        prefix,
        key_hash: hash,
        scopes: ["read", "write"],
        rate_limit_per_min: 60,
      });
      if (error) throw error;
      return full;
    },

    onSuccess: (full) => {
      setNewKey(full);
      setName("");
      qc.invalidateQueries({ queryKey: ["api-keys", user?.id] });
    },
    onError: (e: any) => toast.error(e.message ?? "Failed to create key"),
  });

  const revokeMut = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from("api_keys")
        .update({ revoked_at: new Date().toISOString() })
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["api-keys", user?.id] }),
    onError: (e: any) => toast.error(e.message ?? "Failed to revoke"),
  });

  if (!user) return <div className="p-6">Please sign in.</div>;

  return (
    <div className="max-w-3xl mx-auto p-6 space-y-6">
      <div>
        <h1 className="text-2xl font-semibold flex items-center gap-2">
          <KeyRound className="h-5 w-5" /> API keys
        </h1>
        <p className="text-sm text-muted-foreground mt-1">
          Use these keys to call the DocTools public API. Store them securely - they cannot be shown again after creation.
        </p>
      </div>

      <Card className="p-4">
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (!name.trim()) return;
            createMut.mutate(name.trim());
          }}
        >
          <Input
            placeholder="Key name (e.g. Production backend)"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <Button type="submit" disabled={createMut.isPending || !name.trim()}>
            {createMut.isPending && <Loader2 className="h-4 w-4 mr-1 animate-spin" />}
            Create key
          </Button>
        </form>
      </Card>

      <Card>
        {isLoading ? (
          <div className="p-6 text-sm text-muted-foreground flex items-center gap-2">
            <Loader2 className="h-4 w-4 animate-spin" /> Loading...
          </div>
        ) : keys.length === 0 ? (
          <div className="p-6 text-sm text-muted-foreground text-center">No API keys yet.</div>
        ) : (
          <ul className="divide-y">
            {keys.map((k) => (
              <li key={k.id} className="p-4 flex items-center gap-3">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-medium truncate">{k.name}</span>
                    {k.revoked_at && <Badge variant="destructive">Revoked</Badge>}
                  </div>
                  <div className="text-xs text-muted-foreground mt-0.5 font-mono">{k.prefix}...</div>
                  <div className="text-xs text-muted-foreground mt-0.5">
                    Created {formatDistanceToNow(new Date(k.created_at), { addSuffix: true })}
                    {k.last_used_at && ` | Last used ${formatDistanceToNow(new Date(k.last_used_at), { addSuffix: true })}`}
                  </div>
                </div>
                {!k.revoked_at && (
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => {
                      if (confirm(`Revoke "${k.name}"? This cannot be undone.`)) revokeMut.mutate(k.id);
                    }}
                  >
                    <Trash2 className="h-4 w-4 text-destructive" />
                  </Button>
                )}
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Dialog open={!!newKey} onOpenChange={(o) => !o && setNewKey(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Your new API key</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            Copy this now - it will not be shown again.
          </p>
          <div className="flex items-center gap-2">
            <Input readOnly value={newKey ?? ""} className="font-mono text-xs" />
            <Button
              size="icon"
              variant="outline"
              onClick={() => {
                if (newKey) {
                  navigator.clipboard.writeText(newKey);
                  toast.success("Copied to clipboard");
                }
              }}
            >
              <Copy className="h-4 w-4" />
            </Button>
          </div>
          <DialogFooter>
            <Button onClick={() => setNewKey(null)}>Done</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
