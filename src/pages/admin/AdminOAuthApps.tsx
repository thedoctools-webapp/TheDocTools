import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { readAllRows } from "@/lib/accountExport";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "sonner";
import { KeyRound, ShieldAlert, ShieldCheck, Trash2 } from "lucide-react";

type Row = {
  id: string; owner_id: string; name: string; description: string | null;
  homepage_url: string | null; redirect_uris: string[]; scopes: string[];
  client_id: string; client_secret_prefix: string; status: string;
  created_at: string; last_used_at: string | null;
};

export default function AdminOAuthApps() {
  const qc = useQueryClient();
  const [status, setStatus] = useState<"all" | "active" | "suspended" | "revoked">("all");
  const [search, setSearch] = useState("");

  const { data, isLoading } = useQuery({
    queryKey: ["admin-oauth-apps", status],
    queryFn: async () => {
      // Every matching app is read in pages so the status counts are complete.
      return readAllRows<Row>("oauth_apps", (lo, hi) => {
        let q: any = supabase.from("oauth_apps")
          .select("id, owner_id, name, description, homepage_url, redirect_uris, scopes, client_id, client_secret_prefix, status, created_at, last_used_at")
          .order("created_at", { ascending: false }).order("id", { ascending: true });
        if (status !== "all") q = q.eq("status", status);
        return q.range(lo, hi);
      });
    },
  });

  const setStatusFor = useMutation({
    mutationFn: async ({ id, next }: { id: string; next: string }) => {
      const { error } = await supabase.from("oauth_apps").update({ status: next }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => { toast.success("Status updated"); qc.invalidateQueries({ queryKey: ["admin-oauth-apps"] }); },
    onError: (e: Error) => toast.error(e.message),
  });

  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("oauth_apps").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => { toast.success("App deleted"); qc.invalidateQueries({ queryKey: ["admin-oauth-apps"] }); },
    onError: (e: Error) => toast.error(e.message),
  });

  const filtered = (data ?? []).filter((r) => {
    if (!search) return true;
    const q = search.toLowerCase();
    return r.name.toLowerCase().includes(q) || r.client_id.toLowerCase().includes(q) || r.owner_id.toLowerCase().includes(q);
  });

  const counts = {
    total: data?.length ?? 0,
    active: data?.filter((r) => r.status === "active").length ?? 0,
    suspended: data?.filter((r) => r.status === "suspended").length ?? 0,
    revoked: data?.filter((r) => r.status === "revoked").length ?? 0,
  };

  return (
    <main className="container mx-auto px-4 py-10 max-w-6xl">
      <header className="mb-6 flex items-center gap-3">
        <KeyRound className="h-6 w-6 text-primary" />
        <div>
          <h1 className="text-3xl font-bold tracking-tight">OAuth Applications</h1>
          <p className="text-muted-foreground">Manage every developer-registered OAuth client on the platform.</p>
        </div>
      </header>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6">
        {(["total","active","suspended","revoked"] as const).map((k) => (
          <Card key={k}><CardContent className="py-4"><div className="text-xs uppercase text-muted-foreground">{k}</div><div className="text-2xl font-bold mt-1">{counts[k]}</div></CardContent></Card>
        ))}
      </div>

      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Tabs value={status} onValueChange={(v) => setStatus(v as typeof status)}>
          <TabsList>
            <TabsTrigger value="all">All</TabsTrigger>
            <TabsTrigger value="active">Active</TabsTrigger>
            <TabsTrigger value="suspended">Suspended</TabsTrigger>
            <TabsTrigger value="revoked">Revoked</TabsTrigger>
          </TabsList>
        </Tabs>
        <Input placeholder="Search by name, client id, or owner id" value={search} onChange={(e) => setSearch(e.target.value)} className="max-w-sm" />
      </div>

      {isLoading ? (
        <div className="space-y-3">{Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-28 w-full" />)}</div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-16 text-muted-foreground">No OAuth apps match.</div>
      ) : (
        <div className="space-y-3">
          {filtered.map((a) => (
            <Card key={a.id}>
              <CardHeader className="py-3">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <CardTitle className="flex items-center gap-2 text-base">
                      {a.name}
                      <Badge variant={a.status === "active" ? "default" : a.status === "suspended" ? "secondary" : "destructive"}>{a.status}</Badge>
                    </CardTitle>
                    <div className="text-xs text-muted-foreground mt-1 space-x-2">
                      <span>Owner: <span className="font-mono">{a.owner_id.slice(0, 8)}</span></span>
                      <span>Created: {new Date(a.created_at).toLocaleDateString()}</span>
                      {a.last_used_at && <span>Last used: {new Date(a.last_used_at).toLocaleDateString()}</span>}
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {a.status !== "suspended" && (
                      <Button size="sm" variant="outline" onClick={() => setStatusFor.mutate({ id: a.id, next: "suspended" })}>
                        <ShieldAlert className="h-4 w-4 mr-1" />Suspend
                      </Button>
                    )}
                    {a.status !== "active" && (
                      <Button size="sm" variant="outline" onClick={() => setStatusFor.mutate({ id: a.id, next: "active" })}>
                        <ShieldCheck className="h-4 w-4 mr-1" />Reactivate
                      </Button>
                    )}
                    {a.status !== "revoked" && (
                      <Button size="sm" variant="destructive" onClick={() => setStatusFor.mutate({ id: a.id, next: "revoked" })}>Revoke</Button>
                    )}
                    <Button size="sm" variant="ghost" onClick={() => { if (confirm("Permanently delete this app?")) remove.mutate(a.id); }}>
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="py-2 text-sm space-y-1.5">
                {a.description && <div className="text-muted-foreground">{a.description}</div>}
                <div><span className="text-muted-foreground text-xs mr-2">Client ID</span><code className="font-mono text-xs bg-muted px-2 py-0.5 rounded">{a.client_id}</code></div>
                <div className="flex items-start gap-2 flex-wrap">
                  <span className="text-muted-foreground text-xs">Redirects:</span>
                  {a.redirect_uris.length === 0 ? <span className="text-xs text-muted-foreground">none</span> :
                    a.redirect_uris.map((u) => <Badge key={u} variant="outline" className="font-mono text-xs">{u}</Badge>)}
                </div>
                <div className="flex items-start gap-2 flex-wrap">
                  <span className="text-muted-foreground text-xs">Scopes:</span>
                  {a.scopes.map((s) => <Badge key={s} variant="secondary" className="text-xs">{s}</Badge>)}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </main>
  );
}
