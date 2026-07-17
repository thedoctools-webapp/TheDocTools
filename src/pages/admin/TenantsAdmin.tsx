import { useState } from "react";
import { Helmet } from "react-helmet-async";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { useTenants, useTenantDomains, useTenantTheme, type TenantRow } from "@/hooks/useTenants";
import { Copy, Check, Trash2, Plus, ShieldCheck } from "lucide-react";
import { toast } from "@/hooks/use-toast";

export default function TenantsAdmin() {
  const { tenants, loading, createTenant, deleteTenant, updateTenant } = useTenants();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selected = tenants.find((t) => t.id === selectedId) ?? null;
  const [newTenant, setNewTenant] = useState({ slug: "", name: "", contact_email: "" });
  const [createOpen, setCreateOpen] = useState(false);

  return (
    <div className="container mx-auto max-w-6xl py-8 space-y-6">
      <Helmet>
        <title>Tenants | Admin</title>
        <meta name="description" content="Manage white-label tenants, custom domains and themes." />
      </Helmet>

      <header className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold">White-label tenants</h1>
          <p className="text-sm text-muted-foreground">Manage tenants, custom domains and per-tenant themes.</p>
        </div>
        <Dialog open={createOpen} onOpenChange={setCreateOpen}>
          <DialogTrigger asChild>
            <Button size="sm"><Plus className="mr-1 h-4 w-4" /> New tenant</Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader><DialogTitle>Create tenant</DialogTitle></DialogHeader>
            <div className="space-y-3">
              <div><Label>Slug</Label><Input value={newTenant.slug} onChange={(e) => setNewTenant({ ...newTenant, slug: e.target.value })} placeholder="acme" /></div>
              <div><Label>Name</Label><Input value={newTenant.name} onChange={(e) => setNewTenant({ ...newTenant, name: e.target.value })} placeholder="Acme Inc." /></div>
              <div><Label>Contact email</Label><Input value={newTenant.contact_email} onChange={(e) => setNewTenant({ ...newTenant, contact_email: e.target.value })} placeholder="ops@acme.com" /></div>
            </div>
            <DialogFooter>
              <Button onClick={async () => {
                if (!newTenant.slug || !newTenant.name) { toast({ title: "Slug and name required", variant: "destructive" }); return; }
                const ok = await createTenant(newTenant);
                if (ok) { setCreateOpen(false); setNewTenant({ slug: "", name: "", contact_email: "" }); }
              }}>Create</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </header>

      <div className="grid grid-cols-1 md:grid-cols-[280px_1fr] gap-6">
        <Card>
          <CardHeader><CardTitle className="text-sm">Tenants</CardTitle></CardHeader>
          <CardContent className="space-y-1 p-2">
            {loading && <div className="p-3 text-sm text-muted-foreground">Loading…</div>}
            {!loading && tenants.length === 0 && <div className="p-3 text-sm text-muted-foreground">No tenants yet.</div>}
            {tenants.map((t) => (
              <button
                key={t.id}
                onClick={() => setSelectedId(t.id)}
                className={`w-full text-left px-3 py-2 rounded-md text-sm hover:bg-muted transition-colors ${selectedId === t.id ? "bg-muted" : ""}`}
              >
                <div className="font-medium">{t.name}</div>
                <div className="text-xs text-muted-foreground">{t.slug} · {t.status}</div>
              </button>
            ))}
          </CardContent>
        </Card>

        <div>
          {!selected && <Card><CardContent className="py-16 text-center text-sm text-muted-foreground">Select a tenant to manage domains and theme.</CardContent></Card>}
          {selected && <TenantDetail tenant={selected} onDelete={async () => { const ok = await deleteTenant(selected.id); if (ok) setSelectedId(null); }} onUpdate={(p) => updateTenant(selected.id, p)} />}
        </div>
      </div>
    </div>
  );
}

function TenantDetail({ tenant, onDelete, onUpdate }: { tenant: TenantRow; onDelete: () => void; onUpdate: (p: Partial<TenantRow>) => Promise<boolean> }) {
  return (
    <Card>
      <CardHeader className="flex flex-row items-start justify-between">
        <div>
          <CardTitle>{tenant.name}</CardTitle>
          <CardDescription>{tenant.slug} · <Badge variant="outline">{tenant.status}</Badge></CardDescription>
        </div>
        <Button variant="ghost" size="sm" onClick={onDelete}><Trash2 className="h-4 w-4" /></Button>
      </CardHeader>
      <CardContent>
        <Tabs defaultValue="domains">
          <TabsList>
            <TabsTrigger value="domains">Domains</TabsTrigger>
            <TabsTrigger value="theme">Theme</TabsTrigger>
            <TabsTrigger value="settings">Settings</TabsTrigger>
          </TabsList>
          <TabsContent value="domains" className="pt-4"><DomainsPanel tenantId={tenant.id} /></TabsContent>
          <TabsContent value="theme" className="pt-4"><ThemePanel tenantId={tenant.id} /></TabsContent>
          <TabsContent value="settings" className="pt-4"><SettingsPanel tenant={tenant} onUpdate={onUpdate} /></TabsContent>
        </Tabs>
      </CardContent>
    </Card>
  );
}

function DomainsPanel({ tenantId }: { tenantId: string }) {
  const { domains, addDomain, verifyDomain, removeDomain } = useTenantDomains(tenantId);
  const [newDomain, setNewDomain] = useState("");
  const [copied, setCopied] = useState<string | null>(null);

  return (
    <div className="space-y-4">
      <div className="flex gap-2">
        <Input placeholder="app.customer.com" value={newDomain} onChange={(e) => setNewDomain(e.target.value)} />
        <Button onClick={async () => { if (!newDomain) return; const ok = await addDomain(newDomain); if (ok) setNewDomain(""); }}>Add domain</Button>
      </div>

      <div className="space-y-2">
        {domains.length === 0 && <p className="text-sm text-muted-foreground">No domains yet.</p>}
        {domains.map((d) => (
          <div key={d.id} className="rounded-md border p-3 space-y-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="font-medium">{d.domain}</span>
                {d.is_primary && <Badge variant="secondary">Primary</Badge>}
                {d.is_verified ? <Badge className="bg-green-500/15 text-green-500 border-green-500/30">Verified</Badge> : <Badge variant="outline">Pending</Badge>}
              </div>
              <div className="flex gap-1">
                {!d.is_verified && <Button size="sm" variant="outline" onClick={() => verifyDomain(d.id)}><ShieldCheck className="mr-1 h-3 w-3" /> Mark verified</Button>}
                <Button size="sm" variant="ghost" onClick={() => removeDomain(d.id)}><Trash2 className="h-3 w-3" /></Button>
              </div>
            </div>
            {!d.is_verified && d.verification_token && (
              <div className="rounded bg-muted p-2 text-xs font-mono flex items-center justify-between">
                <div>
                  <div className="text-muted-foreground">TXT _lovable.{d.domain}</div>
                  <div>{d.verification_token}</div>
                </div>
                <Button size="sm" variant="ghost" onClick={() => { navigator.clipboard.writeText(d.verification_token!); setCopied(d.id); setTimeout(() => setCopied(null), 1500); }}>
                  {copied === d.id ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                </Button>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

function ThemePanel({ tenantId }: { tenantId: string }) {
  const { theme, saveTheme } = useTenantTheme(tenantId);
  const [form, setForm] = useState({
    primary_color: theme?.primary_color ?? "#5B8CFF",
    accent_color: theme?.accent_color ?? "#7C3AED",
    background_color: theme?.background_color ?? "#0B1220",
    logo_url: theme?.logo_url ?? "",
    favicon_url: theme?.favicon_url ?? "",
    font_pair: theme?.font_pair ?? "space-grotesk-inter",
    css_overrides: theme?.css_overrides ?? "",
  });

  // reset when theme loads
  useState(() => {
    if (theme) setForm({
      primary_color: theme.primary_color ?? "#5B8CFF",
      accent_color: theme.accent_color ?? "#7C3AED",
      background_color: theme.background_color ?? "#0B1220",
      logo_url: theme.logo_url ?? "",
      favicon_url: theme.favicon_url ?? "",
      font_pair: theme.font_pair ?? "space-grotesk-inter",
      css_overrides: theme.css_overrides ?? "",
    });
  });

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <div><Label>Primary</Label><Input type="color" value={form.primary_color} onChange={(e) => setForm({ ...form, primary_color: e.target.value })} /></div>
        <div><Label>Accent</Label><Input type="color" value={form.accent_color} onChange={(e) => setForm({ ...form, accent_color: e.target.value })} /></div>
        <div><Label>Background</Label><Input type="color" value={form.background_color} onChange={(e) => setForm({ ...form, background_color: e.target.value })} /></div>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <div><Label>Logo URL</Label><Input value={form.logo_url} onChange={(e) => setForm({ ...form, logo_url: e.target.value })} placeholder="https://…/logo.svg" /></div>
        <div><Label>Favicon URL</Label><Input value={form.favicon_url} onChange={(e) => setForm({ ...form, favicon_url: e.target.value })} placeholder="https://…/favicon.ico" /></div>
      </div>
      <div><Label>Font pair</Label><Input value={form.font_pair} onChange={(e) => setForm({ ...form, font_pair: e.target.value })} /></div>
      <div><Label>CSS overrides</Label><Textarea rows={5} value={form.css_overrides} onChange={(e) => setForm({ ...form, css_overrides: e.target.value })} placeholder=":root { --radius: 0.75rem; }" /></div>
      <Button onClick={() => saveTheme(form)}>Save theme</Button>
    </div>
  );
}

function SettingsPanel({ tenant, onUpdate }: { tenant: TenantRow; onUpdate: (p: Partial<TenantRow>) => Promise<boolean> }) {
  const [name, setName] = useState(tenant.name);
  const [contactEmail, setContactEmail] = useState(tenant.contact_email ?? "");
  const [plan, setPlan] = useState(tenant.plan ?? "starter");
  const [status, setStatus] = useState(tenant.status);

  return (
    <div className="space-y-3">
      <div><Label>Name</Label><Input value={name} onChange={(e) => setName(e.target.value)} /></div>
      <div><Label>Contact email</Label><Input value={contactEmail} onChange={(e) => setContactEmail(e.target.value)} /></div>
      <div className="grid grid-cols-2 gap-3">
        <div><Label>Plan</Label><Input value={plan} onChange={(e) => setPlan(e.target.value)} /></div>
        <div><Label>Status</Label><Input value={status} onChange={(e) => setStatus(e.target.value)} /></div>
      </div>
      <Button onClick={() => onUpdate({ name, contact_email: contactEmail, plan, status })}>Save</Button>
    </div>
  );
}
