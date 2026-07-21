import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import { Loader2, CheckCircle2, XCircle, AlertCircle, PlayCircle } from "lucide-react";

interface Listing {
  id: string;
  slug: string;
  name: string;
  status: string;
  developer_id: string;
  price_cents: number;
  currency: string;
  updated_at: string;
}
interface Version {
  id: string;
  listing_id: string;
  version: string;
  status: string;
  submitted_at: string | null;
  changelog: string | null;
}
interface Ledger {
  id: string;
  listing_id: string;
  developer_id: string;
  period_start: string;
  period_end: string;
  installs: number;
  gross_cents: number;
  developer_share_cents: number;
  platform_share_cents: number;
  status: string;
}
interface Config { id: string; listing_id: string | null; developer_bps: number; platform_bps: number }

const fmt = (c: number, cur = "USD") =>
  new Intl.NumberFormat("en-US", { style: "currency", currency: cur }).format(c / 100);

export default function AdminMarketplace() {
  const [queue, setQueue] = useState<Version[]>([]);
  const [listings, setListings] = useState<Listing[]>([]);
  const [ledger, setLedger] = useState<Ledger[]>([]);
  const [config, setConfig] = useState<Config | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [period, setPeriod] = useState({
    period_start: new Date(Date.now() - 30 * 86400000).toISOString().slice(0, 10),
    period_end: new Date().toISOString().slice(0, 10),
    create_payout_run: false,
  });
  const [reviewNotes, setReviewNotes] = useState<Record<string, string>>({});

  async function load() {
    const [v, l, r, c] = await Promise.all([
      supabase.from("listing_versions").select("*").eq("status", "submitted").order("submitted_at", { ascending: false }).limit(50),
      supabase.from("marketplace_listings").select("*").order("updated_at", { ascending: false }).limit(50),
      supabase.from("revenue_share_ledger").select("*").order("period_end", { ascending: false }).limit(100),
      supabase.from("revenue_share_config").select("*").is("listing_id", null).maybeSingle(),
    ]);
    setQueue((v.data ?? []) as Version[]);
    setListings((l.data ?? []) as Listing[]);
    setLedger((r.data ?? []) as Ledger[]);
    setConfig((c.data ?? null) as Config | null);
  }
  useEffect(() => { load(); }, []);

  async function decide(version: Version, action: "approved" | "rejected" | "changes_requested") {
    setBusy(version.id);
    const notes = reviewNotes[version.id] ?? "";
    const nextStatus = action === "approved" ? "approved" : action === "rejected" ? "rejected" : "changes_requested";
    const { error } = await supabase
      .from("listing_versions")
      .update({ status: nextStatus, reviewed_at: new Date().toISOString(), review_notes: notes })
      .eq("id", version.id);
    if (error) { setBusy(null); return toast.error(error.message); }
    await supabase.from("listing_moderation_actions").insert({
      listing_id: version.listing_id,
      version_id: version.id,
      action,
      notes,
    });
    if (action === "approved") {
      await supabase.from("marketplace_listings").update({ status: "published" }).eq("id", version.listing_id);
    }
    setBusy(null);
    toast.success(`Version ${nextStatus}`);
    load();
  }

  async function unpublish(l: Listing) {
    setBusy(l.id);
    await supabase.from("marketplace_listings").update({ status: "unpublished" }).eq("id", l.id);
    await supabase.from("listing_moderation_actions").insert({ listing_id: l.id, action: "unpublished" });
    setBusy(null);
    toast.success("Listing unpublished");
    load();
  }

  async function runReconcile() {
    setBusy("recon");
    const { data, error } = await supabase.functions.invoke("marketplace-reconcile-run", {
      body: {
        period_start: `${period.period_start}T00:00:00Z`,
        period_end: `${period.period_end}T23:59:59Z`,
        create_payout_run: period.create_payout_run,
      },
    });
    setBusy(null);
    if (error) return toast.error(error.message);
    const t = (data as { totals?: { developer_cents: number } })?.totals;
    toast.success(`Reconciled | dev share ${fmt(t?.developer_cents ?? 0)}`);
    load();
  }

  async function saveDefaultShare(devBps: number) {
    const platform = 10000 - devBps;
    const payload = { listing_id: null, developer_bps: devBps, platform_bps: platform };
    const { error } = config
      ? await supabase.from("revenue_share_config").update(payload).eq("id", config.id)
      : await supabase.from("revenue_share_config").insert(payload);
    if (error) return toast.error(error.message);
    toast.success("Share updated");
    load();
  }

  return (
    <div className="container mx-auto py-8 space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Marketplace operations</h1>
        <p className="text-muted-foreground">Moderation queue, listings, revenue-share reconciliation.</p>
      </div>

      <Tabs defaultValue="queue">
        <TabsList>
          <TabsTrigger value="queue">Review queue</TabsTrigger>
          <TabsTrigger value="listings">Listings</TabsTrigger>
          <TabsTrigger value="reconcile">Reconciliation</TabsTrigger>
          <TabsTrigger value="ledger">Ledger</TabsTrigger>
        </TabsList>

        <TabsContent value="queue">
          <Card>
            <CardHeader>
              <CardTitle>Submitted versions ({queue.length})</CardTitle>
              <CardDescription>Approve, request changes, or reject each version.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {queue.length === 0 && <p className="text-sm text-muted-foreground">Nothing awaiting review.</p>}
              {queue.map((v) => (
                <div key={v.id} className="rounded border p-3 space-y-2">
                  <div className="flex items-center gap-2">
                    <Badge>{v.version}</Badge>
                    <span className="text-xs text-muted-foreground">{v.submitted_at ? new Date(v.submitted_at).toLocaleString() : "-"}</span>
                  </div>
                  {v.changelog && <p className="text-sm">{v.changelog}</p>}
                  <Textarea
                    placeholder="Reviewer notes"
                    rows={2}
                    value={reviewNotes[v.id] ?? ""}
                    onChange={(e) => setReviewNotes({ ...reviewNotes, [v.id]: e.target.value })}
                  />
                  <div className="flex gap-2">
                    <Button size="sm" onClick={() => decide(v, "approved")} disabled={busy === v.id}>
                      <CheckCircle2 className="mr-1 h-4 w-4" /> Approve & publish
                    </Button>
                    <Button size="sm" variant="secondary" onClick={() => decide(v, "changes_requested")} disabled={busy === v.id}>
                      <AlertCircle className="mr-1 h-4 w-4" /> Request changes
                    </Button>
                    <Button size="sm" variant="destructive" onClick={() => decide(v, "rejected")} disabled={busy === v.id}>
                      <XCircle className="mr-1 h-4 w-4" /> Reject
                    </Button>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="listings">
          <Card>
            <CardHeader><CardTitle>Listings</CardTitle></CardHeader>
            <CardContent className="space-y-2">
              {listings.map((l) => (
                <div key={l.id} className="flex items-center justify-between rounded border p-3">
                  <div className="min-w-0">
                    <div className="font-medium truncate">{l.name}</div>
                    <div className="text-xs text-muted-foreground">{l.slug} | {fmt(l.price_cents, l.currency)}</div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant={l.status === "published" ? "default" : "secondary"}>{l.status}</Badge>
                    {l.status === "published" && (
                      <Button size="sm" variant="outline" onClick={() => unpublish(l)} disabled={busy === l.id}>Unpublish</Button>
                    )}
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="reconcile">
          <div className="grid gap-4 md:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>Run reconciliation</CardTitle>
                <CardDescription>Aggregates installs and splits revenue by share config.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="grid grid-cols-2 gap-2">
                  <div><Label>Period start</Label><Input type="date" value={period.period_start} onChange={(e) => setPeriod({ ...period, period_start: e.target.value })} /></div>
                  <div><Label>Period end</Label><Input type="date" value={period.period_end} onChange={(e) => setPeriod({ ...period, period_end: e.target.value })} /></div>
                </div>
                <label className="flex items-center gap-2 text-sm">
                  <input type="checkbox" checked={period.create_payout_run} onChange={(e) => setPeriod({ ...period, create_payout_run: e.target.checked })} />
                  Create developer payout run
                </label>
                <Button onClick={runReconcile} disabled={busy === "recon"}>
                  {busy === "recon" ? <Loader2 className="h-4 w-4 animate-spin" /> : <PlayCircle className="h-4 w-4" />} Run
                </Button>
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle>Default revenue share</CardTitle>
                <CardDescription>Applied when a listing has no override.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="text-sm">Developer: {(config?.developer_bps ?? 7000) / 100}% | Platform: {(config?.platform_bps ?? 3000) / 100}%</div>
                <div className="flex items-center gap-2">
                  <Label>Developer bps</Label>
                  <Input
                    type="number"
                    className="w-32"
                    defaultValue={config?.developer_bps ?? 7000}
                    onBlur={(e) => saveDefaultShare(Number(e.target.value))}
                  />
                  <span className="text-xs text-muted-foreground">10000 = 100%</span>
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="ledger">
          <Card>
            <CardHeader><CardTitle>Recent ledger entries</CardTitle></CardHeader>
            <CardContent className="space-y-2">
              {ledger.length === 0 && <p className="text-sm text-muted-foreground">No entries yet | run reconciliation.</p>}
              {ledger.map((r) => (
                <div key={r.id} className="flex items-center justify-between rounded border p-3 text-sm">
                  <div>
                    <div className="font-mono text-xs">{new Date(r.period_start).toLocaleDateString()} | {new Date(r.period_end).toLocaleDateString()}</div>
                    <div className="text-xs text-muted-foreground">installs: {r.installs} | listing {r.listing_id.slice(0, 8)}</div>
                  </div>
                  <div className="text-right">
                    <div>gross {fmt(r.gross_cents)}</div>
                    <div className="text-xs text-muted-foreground">dev {fmt(r.developer_share_cents)} | plat {fmt(r.platform_share_cents)}</div>
                    <Badge variant="outline" className="mt-1">{r.status}</Badge>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
