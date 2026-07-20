import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "sonner";
import { Copy, KeyRound, Plus, RefreshCw, Trash2, ShieldAlert, BarChart3 } from "lucide-react";
import { Link } from "react-router-dom";

type OAuthApp = {
  id: string;
  name: string;
  description: string | null;
  homepage_url: string | null;
  redirect_uris: string[];
  scopes: string[];
  client_id: string;
  client_secret_prefix: string;
  status: string;
  created_at: string;
  last_used_at: string | null;
};

const copy = async (text: string, label = "Copied") => {
  try { await navigator.clipboard.writeText(text); toast.success(label); } catch { toast.error("Copy failed"); }
};

export default function OAuthApps() {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ name: "", description: "", homepage_url: "", redirect_uris: "", scopes: "openid profile email" });
  const [secretModal, setSecretModal] = useState<{ client_id: string; client_secret: string } | null>(null);

  const { data: apps, isLoading } = useQuery({
    queryKey: ["oauth-apps"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("oauth_apps")
        .select("id, name, description, homepage_url, redirect_uris, scopes, client_id, client_secret_prefix, status, created_at, last_used_at")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return (data ?? []) as OAuthApp[];
    },
  });

  const createApp = useMutation({
    mutationFn: async () => {
      const redirects = form.redirect_uris.split(/[\s,]+/).map((s) => s.trim()).filter(Boolean);
      const scopes = form.scopes.split(/[\s,]+/).map((s) => s.trim()).filter(Boolean);
      const { data, error } = await supabase.rpc("create_oauth_app", {
        _name: form.name,
        _description: form.description || null,
        _homepage_url: form.homepage_url || null,
        _redirect_uris: redirects,
        _scopes: scopes.length ? scopes : ["openid", "profile", "email"],
      });
      if (error) throw error;
      return (data as any)?.[0] ?? data;
    },
    onSuccess: (row: any) => {
      setOpen(false);
      setForm({ name: "", description: "", homepage_url: "", redirect_uris: "", scopes: "openid profile email" });
      setSecretModal({ client_id: row.client_id, client_secret: row.client_secret });
      qc.invalidateQueries({ queryKey: ["oauth-apps"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const rotate = useMutation({
    mutationFn: async (id: string) => {
      const { data, error } = await supabase.rpc("rotate_oauth_app_secret", { _app_id: id });
      if (error) throw error;
      return (data as any)?.[0]?.client_secret ?? (data as any)?.client_secret;
    },
    onSuccess: (client_secret: string, id) => {
      const app = apps?.find((a) => a.id === id);
      if (app) setSecretModal({ client_id: app.client_id, client_secret });
      qc.invalidateQueries({ queryKey: ["oauth-apps"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const revoke = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("oauth_apps").update({ status: "revoked" }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => { toast.success("App revoked"); qc.invalidateQueries({ queryKey: ["oauth-apps"] }); },
    onError: (e: Error) => toast.error(e.message),
  });

  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("oauth_apps").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => { toast.success("App deleted"); qc.invalidateQueries({ queryKey: ["oauth-apps"] }); },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <div className="min-h-screen bg-background">
      <Header />
      <main className="container mx-auto px-4 py-10 max-w-5xl">
        <header className="mb-8 flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold tracking-tight mb-2">OAuth Applications</h1>
            <p className="text-muted-foreground">Register OAuth clients to let users sign in to your app with DocTools.</p>
          </div>
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button><Plus className="h-4 w-4 mr-2" />New OAuth App</Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Register OAuth application</DialogTitle>
                <DialogDescription>The client secret is shown once; store it securely.</DialogDescription>
              </DialogHeader>
              <div className="space-y-3">
                <div><Label>Name</Label><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="My integration" /></div>
                <div><Label>Description</Label><Textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} rows={2} /></div>
                <div><Label>Homepage URL</Label><Input value={form.homepage_url} onChange={(e) => setForm({ ...form, homepage_url: e.target.value })} placeholder="https://example.com" /></div>
                <div><Label>Redirect URIs (space or comma separated)</Label><Textarea value={form.redirect_uris} onChange={(e) => setForm({ ...form, redirect_uris: e.target.value })} rows={2} placeholder="https://example.com/oauth/callback" /></div>
                <div><Label>Scopes</Label><Input value={form.scopes} onChange={(e) => setForm({ ...form, scopes: e.target.value })} /></div>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
                <Button onClick={() => createApp.mutate()} disabled={!form.name.trim() || createApp.isPending}>Create</Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </header>

        {isLoading ? (
          <div className="space-y-3">{Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-32 w-full" />)}</div>
        ) : !apps || apps.length === 0 ? (
          <Card>
            <CardContent className="py-16 text-center">
              <KeyRound className="h-10 w-10 mx-auto text-muted-foreground mb-4" />
              <p className="text-muted-foreground">No OAuth apps yet. Create one to get started.</p>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-3">
            {apps.map((a) => (
              <Card key={a.id}>
                <CardHeader>
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <CardTitle className="flex items-center gap-2 text-lg">
                        {a.name}
                        <Badge variant={a.status === "active" ? "default" : a.status === "suspended" ? "secondary" : "destructive"}>{a.status}</Badge>
                      </CardTitle>
                      {a.description && <CardDescription className="mt-1">{a.description}</CardDescription>}
                    </div>
                    <div className="flex gap-2">
                      <Button asChild size="sm" variant="outline">
                        <Link to={`/developers/oauth-apps/${a.id}/analytics`}>
                          <BarChart3 className="h-4 w-4 mr-1" />Analytics
                        </Link>
                      </Button>
                      <Button size="sm" variant="outline" onClick={() => rotate.mutate(a.id)} disabled={rotate.isPending}>
                        <RefreshCw className="h-4 w-4 mr-1" />Rotate secret
                      </Button>
                      {a.status !== "revoked" && (
                        <Button size="sm" variant="outline" onClick={() => revoke.mutate(a.id)}>
                          <ShieldAlert className="h-4 w-4 mr-1" />Revoke
                        </Button>
                      )}
                      <Button size="sm" variant="ghost" onClick={() => { if (confirm("Delete this app permanently?")) remove.mutate(a.id); }}>
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="space-y-2 text-sm">
                  <div className="flex items-center gap-2">
                    <span className="text-muted-foreground w-28">Client ID</span>
                    <code className="font-mono text-xs bg-muted px-2 py-1 rounded">{a.client_id}</code>
                    <Button size="sm" variant="ghost" onClick={() => copy(a.client_id, "Client ID copied")}><Copy className="h-3 w-3" /></Button>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-muted-foreground w-28">Client secret</span>
                    <code className="font-mono text-xs bg-muted px-2 py-1 rounded">{a.client_secret_prefix}…</code>
                  </div>
                  <div className="flex items-start gap-2">
                    <span className="text-muted-foreground w-28 shrink-0">Redirect URIs</span>
                    <div className="flex flex-wrap gap-1">
                      {a.redirect_uris.length === 0 ? <span className="text-muted-foreground text-xs">None</span> :
                        a.redirect_uris.map((u) => <Badge key={u} variant="outline" className="font-mono text-xs">{u}</Badge>)}
                    </div>
                  </div>
                  <div className="flex items-start gap-2">
                    <span className="text-muted-foreground w-28 shrink-0">Scopes</span>
                    <div className="flex flex-wrap gap-1">
                      {a.scopes.map((s) => <Badge key={s} variant="secondary" className="text-xs">{s}</Badge>)}
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}

        <Dialog open={!!secretModal} onOpenChange={(v) => !v && setSecretModal(null)}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Save your client secret</DialogTitle>
              <DialogDescription>This is the only time the secret will be shown. Copy it now.</DialogDescription>
            </DialogHeader>
            {secretModal && (
              <div className="space-y-3">
                <div>
                  <Label>Client ID</Label>
                  <div className="flex gap-2 mt-1">
                    <code className="flex-1 font-mono text-xs bg-muted px-2 py-2 rounded break-all">{secretModal.client_id}</code>
                    <Button size="sm" variant="outline" onClick={() => copy(secretModal.client_id, "Client ID copied")}><Copy className="h-4 w-4" /></Button>
                  </div>
                </div>
                <div>
                  <Label>Client secret</Label>
                  <div className="flex gap-2 mt-1">
                    <code className="flex-1 font-mono text-xs bg-muted px-2 py-2 rounded break-all">{secretModal.client_secret}</code>
                    <Button size="sm" variant="outline" onClick={() => copy(secretModal.client_secret, "Secret copied")}><Copy className="h-4 w-4" /></Button>
                  </div>
                </div>
              </div>
            )}
            <DialogFooter><Button onClick={() => setSecretModal(null)}>I saved it</Button></DialogFooter>
          </DialogContent>
        </Dialog>
      </main>
      <Footer />
    </div>
  );
}
