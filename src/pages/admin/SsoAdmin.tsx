// SAML/SSO admin surface for the current workspace.
// Lists, adds, and toggles enterprise SSO configurations.
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { motion } from "framer-motion";
import { ShieldCheck, Plus, Trash2, Copy } from "lucide-react";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import PageSkeleton from "@/components/PageSkeleton";
import { supabase } from "@/integrations/supabase/client";
import { useWorkspace } from "@/hooks/useWorkspace";

interface SsoConfig {
  id: string;
  workspace_id: string;
  provider: string;
  domain: string | null;
  entity_id: string | null;
  acs_url: string | null;
  metadata_url: string | null;
  is_active: boolean;
  created_at: string;
}

const PROVIDERS = ["okta", "azure_ad", "onelogin", "google_workspace", "generic_saml"];

export default function SsoAdmin() {
  const { workspace, loading: wsLoading } = useWorkspace();
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ provider: "okta", domain: "", metadata_url: "" });

  const wsId = workspace?.id;

  const { data: configs = [], isLoading } = useQuery({
    queryKey: ["sso", wsId],
    enabled: !!wsId,
    queryFn: async () => {
      const { data, error } = await supabase.from("sso_configurations").select("*").eq("workspace_id", wsId!);
      if (error) throw error;
      return (data ?? []) as unknown as SsoConfig[];
    },
  });

  const addMut = useMutation({
    mutationFn: async () => {
      if (!wsId) throw new Error("no workspace");
      const { error } = await (supabase as any).from("sso_configurations").insert({
        workspace_id: wsId,
        provider: form.provider,
        domain: form.domain || null,
        metadata_url: form.metadata_url || null,
        is_active: false,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("SSO configuration added");
      setOpen(false);
      setForm({ provider: "okta", domain: "", metadata_url: "" });
      qc.invalidateQueries({ queryKey: ["sso", wsId] });
    },
    onError: (e: any) => toast.error(e.message ?? "Failed"),
  });

  const toggleMut = useMutation({
    mutationFn: async (c: SsoConfig) => {
      const { error } = await supabase.from("sso_configurations").update({ is_active: !c.is_active }).eq("id", c.id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["sso", wsId] }),
  });

  const delMut = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("sso_configurations").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["sso", wsId] }),
  });

  if (wsLoading || isLoading) return <PageSkeleton />;

  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <Header />
      <main className="flex-1 py-12">
        <div className="container max-w-4xl">
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
            <div className="mb-6 flex items-center justify-between">
              <div>
                <h1 className="font-display text-3xl font-bold flex items-center gap-2">
                  <ShieldCheck className="h-8 w-8" /> Enterprise SSO
                </h1>
                <p className="text-muted-foreground mt-1">
                  Connect your identity provider (Okta, Azure AD, OneLogin, Google Workspace, or any SAML 2.0 IdP).
                </p>
              </div>
              <Dialog open={open} onOpenChange={setOpen}>
                <DialogTrigger asChild>
                  <Button className="gap-2"><Plus className="h-4 w-4" /> Add IdP</Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader><DialogTitle>Add SAML IdP</DialogTitle></DialogHeader>
                  <div className="space-y-3">
                    <div className="space-y-1.5">
                      <Label>Provider</Label>
                      <Select value={form.provider} onValueChange={(v) => setForm({ ...form, provider: v })}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          {PROVIDERS.map((p) => <SelectItem key={p} value={p}>{p}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="sso-domain">Email domain</Label>
                      <Input id="sso-domain" placeholder="acme.com" value={form.domain} onChange={(e) => setForm({ ...form, domain: e.target.value })} />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="sso-meta">IdP metadata URL</Label>
                      <Input id="sso-meta" placeholder="https://idp.example.com/metadata" value={form.metadata_url} onChange={(e) => setForm({ ...form, metadata_url: e.target.value })} />
                    </div>
                    <p className="text-xs text-muted-foreground">
                      After adding, our team completes the handshake with your IdP and enables login.
                    </p>
                  </div>
                  <DialogFooter>
                    <Button onClick={() => addMut.mutate()} disabled={!form.domain || !form.metadata_url || addMut.isPending}>Add</Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>
            </div>

            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base">Configurations</CardTitle>
                <CardDescription>Service provider ACS URL and Entity ID are shown once activated.</CardDescription>
              </CardHeader>
              <CardContent>
                {configs.length === 0 ? (
                  <p className="text-sm text-muted-foreground py-8 text-center">No IdP configured.</p>
                ) : (
                  <ul className="divide-y">
                    {configs.map((c) => (
                      <li key={c.id} className="py-3">
                        <div className="flex items-center gap-3">
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="font-medium capitalize">{c.provider.replace(/_/g, " ")}</span>
                              {c.domain && <Badge variant="secondary">{c.domain}</Badge>}
                              <Badge variant={c.is_active ? "default" : "outline"}>
                                {c.is_active ? "Active" : "Pending"}
                              </Badge>
                            </div>
                            {c.metadata_url && (
                              <div className="text-xs text-muted-foreground mt-0.5 font-mono truncate">
                                Metadata: {c.metadata_url}
                              </div>
                            )}
                            {c.acs_url && (
                              <div className="mt-2 flex items-center gap-2 text-xs">
                                <span className="text-muted-foreground">ACS URL:</span>
                                <code className="bg-muted px-1.5 py-0.5 rounded truncate flex-1">{c.acs_url}</code>
                                <Button
                                  variant="ghost" size="icon"
                                  onClick={() => { navigator.clipboard.writeText(c.acs_url!); toast.success("Copied"); }}
                                >
                                  <Copy className="h-3 w-3" />
                                </Button>
                              </div>
                            )}
                            {c.entity_id && (
                              <div className="mt-1 flex items-center gap-2 text-xs">
                                <span className="text-muted-foreground">Entity ID:</span>
                                <code className="bg-muted px-1.5 py-0.5 rounded truncate flex-1">{c.entity_id}</code>
                                <Button
                                  variant="ghost" size="icon"
                                  onClick={() => { navigator.clipboard.writeText(c.entity_id!); toast.success("Copied"); }}
                                >
                                  <Copy className="h-3 w-3" />
                                </Button>
                              </div>
                            )}
                          </div>
                          <Switch checked={c.is_active} onCheckedChange={() => toggleMut.mutate(c)} />
                          <Button variant="ghost" size="icon" onClick={() => { if (confirm("Delete this configuration?")) delMut.mutate(c.id); }} aria-label="Delete SSO configuration">
                            <Trash2 className="h-4 w-4 text-destructive" />
                          </Button>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>
          </motion.div>
        </div>
      </main>
      <Footer />
    </div>
  );
}
