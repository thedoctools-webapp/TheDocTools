import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Building2, Globe, Palette, KeyRound, FileText, Plus, Trash2, CheckCircle2, Clock } from "lucide-react";
import { toast } from "sonner";

/* -------- Tenants -------- */
function TenantsTab() {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [email, setEmail] = useState("");

  const { data: tenants } = useQuery({
    queryKey: ["admin_tenants"],
    queryFn: async () => {
      const { data, error } = await supabase.from("tenants").select("*").order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });

  const create = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("tenants").insert({
        name, slug: slug || name.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
        contact_email: email, plan: "enterprise", status: "active",
      });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Tenant created");
      setOpen(false); setName(""); setSlug(""); setEmail("");
      qc.invalidateQueries({ queryKey: ["admin_tenants"] });
    },
    onError: (e: any) => toast.error(e.message),
  });

  const setStatus = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: string }) => {
      const { error } = await supabase.from("tenants").update({ status }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["admin_tenants"] }),
  });

  return (
    <div>
      <div className="flex justify-end mb-4">
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button><Plus className="h-4 w-4 mr-2" /> New tenant</Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader><DialogTitle>Create tenant</DialogTitle></DialogHeader>
            <div className="space-y-3">
              <div><Label>Name</Label><Input value={name} onChange={(e) => setName(e.target.value)} /></div>
              <div><Label>Slug</Label><Input value={slug} onChange={(e) => setSlug(e.target.value)} placeholder="auto-generated" /></div>
              <div><Label>Contact email</Label><Input value={email} onChange={(e) => setEmail(e.target.value)} /></div>
            </div>
            <DialogFooter>
              <Button onClick={() => create.mutate()} disabled={!name || create.isPending}>Create</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
      <div className="space-y-2">
        {!tenants?.length ? (
          <Card className="p-8 text-center text-muted-foreground">No tenants yet.</Card>
        ) : tenants.map((t: any) => (
          <Card key={t.id} className="p-4 flex items-center justify-between gap-3 flex-wrap">
            <div className="min-w-0">
              <div className="flex items-center gap-2 mb-1">
                <h3 className="font-semibold">{t.name}</h3>
                <Badge variant={t.status === "active" ? "default" : "secondary"}>{t.status}</Badge>
                <Badge variant="outline">{t.plan}</Badge>
              </div>
              <p className="text-xs text-muted-foreground">{t.slug} - {t.contact_email}</p>
            </div>
            <Select value={t.status} onValueChange={(v) => setStatus.mutate({ id: t.id, status: v })}>
              <SelectTrigger className="w-36"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="active">Active</SelectItem>
                <SelectItem value="suspended">Suspended</SelectItem>
                <SelectItem value="cancelled">Cancelled</SelectItem>
              </SelectContent>
            </Select>
          </Card>
        ))}
      </div>
    </div>
  );
}

/* -------- Domains -------- */
function DomainsTab() {
  const qc = useQueryClient();
  const [tenantId, setTenantId] = useState("");
  const [domain, setDomain] = useState("");

  const { data: tenants } = useQuery({
    queryKey: ["tenants_for_domains"],
    queryFn: async () => (await supabase.from("tenants").select("id,name").order("name")).data ?? [],
  });
  const { data: domains } = useQuery({
    queryKey: ["admin_domains"],
    queryFn: async () => (await supabase.from("tenant_domains").select("*, tenants(name)").order("created_at", { ascending: false })).data ?? [],
  });

  const create = useMutation({
    mutationFn: async () => {
      const token = crypto.randomUUID().replace(/-/g, "");
      const { error } = await supabase.from("tenant_domains").insert({
        tenant_id: tenantId, domain, is_primary: false, is_verified: false, verification_token: token,
      });
      if (error) throw error;
    },
    onSuccess: () => { toast.success("Domain added - awaiting verification"); setDomain(""); qc.invalidateQueries({ queryKey: ["admin_domains"] }); },
    onError: (e: any) => toast.error(e.message),
  });
  const verify = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("tenant_domains").update({ is_verified: true }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => { toast.success("Domain verified"); qc.invalidateQueries({ queryKey: ["admin_domains"] }); },
  });
  const remove = useMutation({
    mutationFn: async (id: string) => { await supabase.from("tenant_domains").delete().eq("id", id); },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["admin_domains"] }),
  });

  return (
    <div>
      <Card className="p-4 mb-4 flex gap-2 flex-wrap items-end">
        <div className="flex-1 min-w-[200px]">
          <Label>Tenant</Label>
          <Select value={tenantId} onValueChange={setTenantId}>
            <SelectTrigger><SelectValue placeholder="Select tenant" /></SelectTrigger>
            <SelectContent>{tenants?.map((t: any) => <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>)}</SelectContent>
          </Select>
        </div>
        <div className="flex-1 min-w-[200px]">
          <Label>Domain</Label>
          <Input value={domain} onChange={(e) => setDomain(e.target.value)} placeholder="app.example.com" />
        </div>
        <Button onClick={() => create.mutate()} disabled={!tenantId || !domain}>Add</Button>
      </Card>
      <div className="space-y-2">
        {!domains?.length ? (
          <Card className="p-8 text-center text-muted-foreground">No domains configured.</Card>
        ) : domains.map((d: any) => (
          <Card key={d.id} className="p-4 flex items-center justify-between gap-3 flex-wrap">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <Globe className="h-4 w-4" />
                <span className="font-medium">{d.domain}</span>
                {d.is_verified ? (
                  <Badge className="gap-1"><CheckCircle2 className="h-3 w-3" /> Verified</Badge>
                ) : (
                  <Badge variant="secondary" className="gap-1"><Clock className="h-3 w-3" /> Pending</Badge>
                )}
              </div>
              <p className="text-xs text-muted-foreground mt-1">{d.tenants?.name}</p>
              {!d.is_verified && (
                <p className="text-xs mt-1">
                  Add TXT record <code className="px-1 bg-muted rounded">doctools-verify={d.verification_token}</code>
                </p>
              )}
            </div>
            <div className="flex gap-2">
              {!d.is_verified && <Button size="sm" variant="outline" onClick={() => verify.mutate(d.id)}>Mark verified</Button>}
              <Button size="icon" variant="ghost" onClick={() => remove.mutate(d.id)} aria-label="Delete domain"><Trash2 className="h-4 w-4" /></Button>
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}

/* -------- Themes -------- */
function ThemesTab() {
  const qc = useQueryClient();
  const [tenantId, setTenantId] = useState("");
  const [primary, setPrimary] = useState("#5B8CFF");
  const [accent, setAccent] = useState("#8B5CF6");
  const [logo, setLogo] = useState("");

  const { data: tenants } = useQuery({
    queryKey: ["tenants_for_themes"],
    queryFn: async () => (await supabase.from("tenants").select("id,name").order("name")).data ?? [],
  });
  const { data: themes } = useQuery({
    queryKey: ["admin_themes"],
    queryFn: async () => (await supabase.from("tenant_themes").select("*, tenants(name)")).data ?? [],
  });
  const save = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("tenant_themes").upsert({
        tenant_id: tenantId, primary_color: primary, accent_color: accent, logo_url: logo || null,
      }, { onConflict: "tenant_id" });
      if (error) throw error;
    },
    onSuccess: () => { toast.success("Theme saved"); qc.invalidateQueries({ queryKey: ["admin_themes"] }); },
    onError: (e: any) => toast.error(e.message),
  });

  return (
    <div>
      <Card className="p-4 mb-4 space-y-3">
        <div>
          <Label>Tenant</Label>
          <Select value={tenantId} onValueChange={setTenantId}>
            <SelectTrigger><SelectValue placeholder="Select tenant" /></SelectTrigger>
            <SelectContent>{tenants?.map((t: any) => <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>)}</SelectContent>
          </Select>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div><Label>Primary color</Label><Input type="color" value={primary} onChange={(e) => setPrimary(e.target.value)} /></div>
          <div><Label>Accent color</Label><Input type="color" value={accent} onChange={(e) => setAccent(e.target.value)} /></div>
        </div>
        <div><Label>Logo URL</Label><Input value={logo} onChange={(e) => setLogo(e.target.value)} /></div>
        <Button onClick={() => save.mutate()} disabled={!tenantId}>Save theme</Button>
      </Card>
      <div className="space-y-2">
        {themes?.map((t: any) => (
          <Card key={t.id} className="p-4 flex items-center gap-3">
            <Palette className="h-4 w-4" />
            <span className="font-medium">{t.tenants?.name}</span>
            <div className="h-5 w-5 rounded border" style={{ background: t.primary_color }} />
            <div className="h-5 w-5 rounded border" style={{ background: t.accent_color }} />
            {t.logo_url && <img src={t.logo_url} alt="" className="h-6" />}
          </Card>
        ))}
      </div>
    </div>
  );
}

/* -------- SSO -------- */
function SsoTab() {
  const qc = useQueryClient();
  const [form, setForm] = useState({ workspace_id: "", provider: "saml", domain: "", entity_id: "", acs_url: "", metadata_url: "" });

  const { data: configs } = useQuery({
    queryKey: ["admin_sso"],
    queryFn: async () => (await supabase.from("sso_configurations").select("*").order("created_at", { ascending: false })).data ?? [],
  });
  const create = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("sso_configurations").insert({ ...form, is_active: true });
      if (error) throw error;
    },
    onSuccess: () => { toast.success("SSO config added"); qc.invalidateQueries({ queryKey: ["admin_sso"] }); },
    onError: (e: any) => toast.error(e.message),
  });
  const toggle = useMutation({
    mutationFn: async ({ id, active }: { id: string; active: boolean }) => {
      const { error } = await supabase.from("sso_configurations").update({ is_active: active }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["admin_sso"] }),
  });

  return (
    <div>
      <Card className="p-4 mb-4 space-y-3">
        <h3 className="font-semibold">New SSO configuration</h3>
        <div className="grid grid-cols-2 gap-3">
          <div><Label>Workspace ID</Label><Input value={form.workspace_id} onChange={(e) => setForm({ ...form, workspace_id: e.target.value })} /></div>
          <div>
            <Label>Provider</Label>
            <Select value={form.provider} onValueChange={(v) => setForm({ ...form, provider: v })}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="saml">SAML</SelectItem>
                <SelectItem value="oidc">OIDC</SelectItem>
                <SelectItem value="azure_ad">Azure AD</SelectItem>
                <SelectItem value="okta">Okta</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div><Label>Domain</Label><Input value={form.domain} onChange={(e) => setForm({ ...form, domain: e.target.value })} /></div>
          <div><Label>Entity ID</Label><Input value={form.entity_id} onChange={(e) => setForm({ ...form, entity_id: e.target.value })} /></div>
          <div><Label>ACS URL</Label><Input value={form.acs_url} onChange={(e) => setForm({ ...form, acs_url: e.target.value })} /></div>
          <div><Label>Metadata URL</Label><Input value={form.metadata_url} onChange={(e) => setForm({ ...form, metadata_url: e.target.value })} /></div>
        </div>
        <Button onClick={() => create.mutate()} disabled={!form.workspace_id || !form.domain}>Add</Button>
      </Card>
      <div className="space-y-2">
        {!configs?.length ? (
          <Card className="p-8 text-center text-muted-foreground">No SSO configurations.</Card>
        ) : configs.map((c: any) => (
          <Card key={c.id} className="p-4 flex items-center justify-between gap-3 flex-wrap">
            <div>
              <div className="flex items-center gap-2">
                <KeyRound className="h-4 w-4" />
                <span className="font-medium">{c.domain}</span>
                <Badge variant="outline">{c.provider}</Badge>
                {c.is_active ? <Badge>Active</Badge> : <Badge variant="secondary">Disabled</Badge>}
              </div>
              <p className="text-xs text-muted-foreground mt-1">Workspace {c.workspace_id.slice(0, 8)}...</p>
            </div>
            <Button size="sm" variant="outline" onClick={() => toggle.mutate({ id: c.id, active: !c.is_active })}>
              {c.is_active ? "Disable" : "Enable"}
            </Button>
          </Card>
        ))}
      </div>
    </div>
  );
}

/* -------- Enterprise quotes -------- */
function QuotesTab() {
  const qc = useQueryClient();
  const { data: quotes } = useQuery({
    queryKey: ["admin_quotes"],
    queryFn: async () => (await supabase.from("enterprise_quotes").select("*").order("created_at", { ascending: false })).data ?? [],
  });
  const update = useMutation({
    mutationFn: async ({ id, status, price }: { id: string; status: string; price?: number }) => {
      const patch: any = { status };
      if (price != null) { patch.quoted_price_cents = price; patch.quoted_at = new Date().toISOString(); }
      const { error } = await supabase.from("enterprise_quotes").update(patch).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => { toast.success("Quote updated"); qc.invalidateQueries({ queryKey: ["admin_quotes"] }); },
  });

  return (
    <div className="space-y-2">
      {!quotes?.length ? (
        <Card className="p-8 text-center text-muted-foreground">No enterprise quote requests.</Card>
      ) : quotes.map((q: any) => (
        <Card key={q.id} className="p-4">
          <div className="flex items-start justify-between gap-3 flex-wrap">
            <div className="min-w-0">
              <div className="flex items-center gap-2 mb-1">
                <FileText className="h-4 w-4" />
                <h3 className="font-semibold">{q.company_name}</h3>
                <Badge variant="outline">{q.status}</Badge>
              </div>
              <p className="text-sm">{q.contact_name} - {q.contact_email}</p>
              <p className="text-xs text-muted-foreground mt-1">{q.seats} seats</p>
              {q.notes && <p className="text-sm mt-2 text-muted-foreground">{q.notes}</p>}
              {q.quoted_price_cents && (
                <p className="text-sm mt-2 font-medium">Quoted: ${(q.quoted_price_cents / 100).toFixed(2)}</p>
              )}
            </div>
            <div className="flex gap-2 flex-wrap">
              <Button size="sm" variant="outline" onClick={() => {
                const raw = prompt("Quote price (USD)"); if (!raw) return;
                update.mutate({ id: q.id, status: "quoted", price: Math.round(parseFloat(raw) * 100) });
              }}>Send quote</Button>
              <Button size="sm" variant="outline" onClick={() => update.mutate({ id: q.id, status: "won" })}>Won</Button>
              <Button size="sm" variant="ghost" onClick={() => update.mutate({ id: q.id, status: "lost" })}>Lost</Button>
            </div>
          </div>
        </Card>
      ))}
    </div>
  );
}

export default function AdminEnterprise() {
  return (
    <div className="min-h-dvh bg-background flex flex-col">
      <Header />
      <main className="flex-1 container mx-auto px-4 py-10 max-w-5xl">
        <div className="mb-8">
          <div className="flex items-center gap-2 mb-2">
            <Building2 className="h-6 w-6" />
            <h1 className="text-3xl font-bold">Enterprise & White-label</h1>
          </div>
          <p className="text-muted-foreground">Manage tenants, domains, branding, SSO, and enterprise sales.</p>
        </div>
        <Tabs defaultValue="tenants">
          <TabsList className="mb-6">
            <TabsTrigger value="tenants">Tenants</TabsTrigger>
            <TabsTrigger value="domains">Domains</TabsTrigger>
            <TabsTrigger value="themes">Branding</TabsTrigger>
            <TabsTrigger value="sso">SSO</TabsTrigger>
            <TabsTrigger value="quotes">Quotes</TabsTrigger>
          </TabsList>
          <TabsContent value="tenants"><TenantsTab /></TabsContent>
          <TabsContent value="domains"><DomainsTab /></TabsContent>
          <TabsContent value="themes"><ThemesTab /></TabsContent>
          <TabsContent value="sso"><SsoTab /></TabsContent>
          <TabsContent value="quotes"><QuotesTab /></TabsContent>
        </Tabs>
      </main>
      <Footer />
    </div>
  );
}
