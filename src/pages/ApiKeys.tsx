import { useState } from "react";
import { Helmet } from "react-helmet-async";
import { formatDistanceToNow } from "date-fns";
import { Copy, Key, Plus, Trash2, Activity } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { toast } from "sonner";
import {
  useMyApiKeys,
  useCreateApiKey,
  useRevokeApiKey,
  useMyApiRequestLogs,
} from "@/hooks/useApiKeys";

export default function ApiKeys() {
  const [name, setName] = useState("");
  const [freshKey, setFreshKey] = useState<string | null>(null);
  const { data: keys, isLoading } = useMyApiKeys();
  const { data: logs } = useMyApiRequestLogs();
  const create = useCreateApiKey();
  const revoke = useRevokeApiKey();

  const onCreate = async () => {
    if (!name.trim()) {
      toast.error("Give the key a name");
      return;
    }
    const res = await create.mutateAsync({ name });
    setFreshKey(res.raw);
    setName("");
  };

  const copy = (v: string) => {
    navigator.clipboard.writeText(v);
    toast.success("Copied");
  };

  return (
    <div className="container mx-auto px-4 py-8 max-w-4xl">
      <Helmet>
        <title>API keys | DocTools</title>
        <meta name="description" content="Manage your DocTools API keys for programmatic access." />
      </Helmet>

      <div className="mb-6 flex items-center gap-3">
        <Key className="h-6 w-6 text-primary" aria-hidden="true" />
        <div>
          <h1 className="text-3xl font-bold tracking-tight">API keys</h1>
          <p className="text-sm text-muted-foreground">
            Programmatic access to DocTools. Send `Authorization: Bearer &lt;key&gt;` to the API gateway.
          </p>
        </div>
      </div>

      {freshKey && (
        <Alert className="mb-6 border-primary/40">
          <AlertTitle>Copy your key now</AlertTitle>
          <AlertDescription className="space-y-3">
            <p className="text-sm">This is the only time you will see the full key. Store it in a password manager.</p>
            <div className="flex items-center gap-2">
              <code className="flex-1 p-2 bg-muted rounded text-xs font-mono break-all">{freshKey}</code>
              <Button size="sm" variant="outline" onClick={() => copy(freshKey)}>
                <Copy className="h-4 w-4" />
              </Button>
            </div>
            <Button size="sm" variant="ghost" onClick={() => setFreshKey(null)}>Dismiss</Button>
          </AlertDescription>
        </Alert>
      )}

      <Card className="mb-6">
        <CardHeader>
          <CardTitle className="text-base">Create a new key</CardTitle>
          <CardDescription>Default scope: read. Rate limit: 60 requests/minute.</CardDescription>
        </CardHeader>
        <CardContent className="flex items-end gap-3 flex-wrap">
          <div className="flex-1 min-w-[200px]">
            <Label htmlFor="key-name">Name</Label>
            <Input
              id="key-name"
              placeholder="Production server"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>
          <Button onClick={onCreate} disabled={create.isPending}>
            <Plus className="h-4 w-4 mr-2" /> Create key
          </Button>
        </CardContent>
      </Card>

      <Card className="mb-6">
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Your keys</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="p-4 space-y-3">
              {Array.from({ length: 2 }).map((_, i) => <Skeleton key={i} className="h-14 w-full" />)}
            </div>
          ) : !keys || keys.length === 0 ? (
            <div className="p-10 text-center text-sm text-muted-foreground">
              No API keys yet.
            </div>
          ) : (
            <ul className="divide-y divide-border">
              {keys.map((k) => (
                <li key={k.id} className="p-4 flex items-center gap-3 flex-wrap">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-medium truncate">{k.name}</span>
                      {k.revoked_at && <Badge variant="destructive">Revoked</Badge>}
                      {k.scopes.map((s) => (
                        <Badge key={s} variant="secondary" className="text-xs">{s}</Badge>
                      ))}
                    </div>
                    <div className="text-xs text-muted-foreground mt-1 font-mono">
                      dt_{k.prefix}_••••••••
                    </div>
                    <div className="text-xs text-muted-foreground mt-1">
                      Created {formatDistanceToNow(new Date(k.created_at), { addSuffix: true })}
                      {k.last_used_at && ` | Last used ${formatDistanceToNow(new Date(k.last_used_at), { addSuffix: true })}`}
                    </div>
                  </div>
                  {!k.revoked_at && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => revoke.mutate(k.id)}
                      disabled={revoke.isPending}
                    >
                      <Trash2 className="h-4 w-4 mr-2" /> Revoke
                    </Button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <Activity className="h-4 w-4" /> Recent requests
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {!logs || logs.length === 0 ? (
            <div className="p-8 text-center text-sm text-muted-foreground">No API traffic yet.</div>
          ) : (
            <ul className="divide-y divide-border text-sm">
              {logs.map((l) => (
                <li key={l.id} className="p-3 flex items-center gap-3 font-mono text-xs">
                  <Badge variant={l.status < 400 ? "secondary" : "destructive"} className="w-14 justify-center">
                    {l.status}
                  </Badge>
                  <span className="w-14 text-muted-foreground">{l.method}</span>
                  <span className="flex-1 truncate">{l.path}</span>
                  <span className="text-muted-foreground">{l.latency_ms ?? 0}ms</span>
                  <span className="text-muted-foreground w-24 text-right">
                    {formatDistanceToNow(new Date(l.created_at), { addSuffix: true })}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
