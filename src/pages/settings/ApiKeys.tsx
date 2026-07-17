import { useState } from "react";
import { Helmet } from "react-helmet-async";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { toast } from "sonner";
import { Copy, Key, Loader2, Plus, Trash2 } from "lucide-react";
import { useApiKeys, type ApiKey } from "@/hooks/useApiKeys";
import { formatDistanceToNow } from "date-fns";

const SCOPES = [
  { id: "read", label: "Read", desc: "List and fetch resources" },
  { id: "write", label: "Write", desc: "Create and update resources" },
  { id: "execute", label: "Execute", desc: "Run tools and workflows" },
  { id: "admin", label: "Admin", desc: "Manage account settings" },
];

export default function ApiKeysPage() {
  const { keys, loading, createKey, revokeKey } = useApiKeys();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [selectedScopes, setSelectedScopes] = useState<string[]>(["read"]);
  const [creating, setCreating] = useState(false);
  const [newKeyValue, setNewKeyValue] = useState<string | null>(null);

  const toggleScope = (id: string) =>
    setSelectedScopes((prev) => (prev.includes(id) ? prev.filter((s) => s !== id) : [...prev, id]));

  const handleCreate = async () => {
    if (!name.trim()) return toast.error("Give the key a name");
    if (!selectedScopes.length) return toast.error("Select at least one scope");
    setCreating(true);
    try {
      const { raw } = await createKey(name.trim().slice(0, 80), selectedScopes);
      setNewKeyValue(raw);
      setName("");
      setSelectedScopes(["read"]);
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setCreating(false);
    }
  };

  const handleRevoke = async (key: ApiKey) => {
    if (!confirm(`Revoke "${key.name}"? This cannot be undone.`)) return;
    try {
      await revokeKey(key.id);
      toast.success("Key revoked");
    } catch (e) {
      toast.error((e as Error).message);
    }
  };

  const copyKey = async (value: string) => {
    await navigator.clipboard.writeText(value);
    toast.success("Copied to clipboard");
  };

  return (
    <div className="container mx-auto max-w-4xl px-4 py-8">
      <Helmet>
        <title>API Keys | DocTools</title>
        <meta name="description" content="Create and manage API keys for programmatic access to DocTools." />
      </Helmet>

      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">API Keys</h1>
          <p className="text-muted-foreground mt-1">
            Programmatic access to DocTools. Keep secrets safe | keys are shown once.
          </p>
        </div>
        <Button onClick={() => setOpen(true)}>
          <Plus className="mr-2 h-4 w-4" /> New key
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Key className="h-4 w-4" /> Your keys
          </CardTitle>
          <CardDescription>Include the raw key as a Bearer token on requests to /api/v1.</CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex items-center justify-center py-8 text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" />
            </div>
          ) : keys.length === 0 ? (
            <p className="text-muted-foreground py-8 text-center">No API keys yet.</p>
          ) : (
            <div className="divide-y">
              {keys.map((k) => (
                <div key={k.id} className="flex items-center justify-between gap-4 py-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="font-medium">{k.name}</span>
                      {k.revoked_at ? (
                        <Badge variant="destructive">Revoked</Badge>
                      ) : (
                        <Badge variant="secondary">Active</Badge>
                      )}
                    </div>
                    <div className="text-muted-foreground mt-1 flex flex-wrap items-center gap-2 text-xs">
                      <code className="bg-muted rounded px-1.5 py-0.5">dt_{k.prefix}_...</code>
                      <span>{k.scopes.join(", ")}</span>
                      <span>{k.rate_limit_per_min}/min</span>
                      <span>created {formatDistanceToNow(new Date(k.created_at), { addSuffix: true })}</span>
                      {k.last_used_at && (
                        <span>| last used {formatDistanceToNow(new Date(k.last_used_at), { addSuffix: true })}</span>
                      )}
                    </div>
                  </div>
                  {!k.revoked_at && (
                    <Button variant="ghost" size="sm" onClick={() => handleRevoke(k)}>
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  )}
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog
        open={open}
        onOpenChange={(v) => {
          setOpen(v);
          if (!v) setNewKeyValue(null);
        }}
      >
        <DialogContent>
          {newKeyValue ? (
            <>
              <DialogHeader>
                <DialogTitle>Copy your key now</DialogTitle>
                <DialogDescription>
                  This is the only time you will see the full key. Store it in a password manager or secret vault.
                </DialogDescription>
              </DialogHeader>
              <div className="bg-muted flex items-center gap-2 rounded-md p-3">
                <code className="flex-1 break-all text-sm">{newKeyValue}</code>
                <Button size="sm" variant="secondary" onClick={() => copyKey(newKeyValue)}>
                  <Copy className="h-4 w-4" />
                </Button>
              </div>
              <DialogFooter>
                <Button onClick={() => setOpen(false)}>Done</Button>
              </DialogFooter>
            </>
          ) : (
            <>
              <DialogHeader>
                <DialogTitle>Create API key</DialogTitle>
                <DialogDescription>Pick a name and the scopes this key can use.</DialogDescription>
              </DialogHeader>
              <div className="space-y-4">
                <div>
                  <Label htmlFor="key-name">Name</Label>
                  <Input
                    id="key-name"
                    value={name}
                    maxLength={80}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Production server"
                  />
                </div>
                <div>
                  <Label>Scopes</Label>
                  <div className="mt-2 space-y-2">
                    {SCOPES.map((s) => (
                      <label key={s.id} className="flex items-start gap-2 rounded-md border p-2 cursor-pointer">
                        <Checkbox
                          checked={selectedScopes.includes(s.id)}
                          onCheckedChange={() => toggleScope(s.id)}
                        />
                        <div>
                          <div className="text-sm font-medium">{s.label}</div>
                          <div className="text-muted-foreground text-xs">{s.desc}</div>
                        </div>
                      </label>
                    ))}
                  </div>
                </div>
              </div>
              <DialogFooter>
                <Button variant="ghost" onClick={() => setOpen(false)} disabled={creating}>
                  Cancel
                </Button>
                <Button onClick={handleCreate} disabled={creating}>
                  {creating && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  Create key
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
