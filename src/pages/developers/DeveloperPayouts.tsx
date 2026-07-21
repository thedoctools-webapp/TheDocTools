import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import DeveloperPayoutMethods from "@/components/developer/DeveloperPayoutMethods";

interface Payout {
  id: string; run_id: string; amount_cents: number; currency: string; status: string; paid_at: string | null; created_at: string;
}
interface Ledger {
  id: string; period_start: string; period_end: string; installs: number; gross_cents: number;
  developer_share_cents: number; status: string; listing_id: string;
}
interface TaxForm {
  id: string; form_type: string; status: string; tax_id_last4: string | null; country: string | null;
  legal_name: string | null; submitted_at: string; expires_at: string | null;
}

const fmt = (c: number, cur = "USD") =>
  new Intl.NumberFormat("en-US", { style: "currency", currency: cur }).format(c / 100);

export default function DeveloperPayouts() {
  const { user } = useAuth();
  const [payouts, setPayouts] = useState<Payout[]>([]);
  const [ledger, setLedger] = useState<Ledger[]>([]);
  const [forms, setForms] = useState<TaxForm[]>([]);
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({ form_type: "W-9", tax_id_last4: "", country: "US", legal_name: "", business_name: "" });

  async function load() {
    if (!user) return;
    const [p, l, f] = await Promise.all([
      supabase.from("developer_payouts").select("*").eq("developer_id", user.id).order("created_at", { ascending: false }),
      supabase.from("revenue_share_ledger").select("*").eq("developer_id", user.id).order("period_end", { ascending: false }).limit(50),
      supabase.from("developer_tax_forms").select("*").eq("developer_id", user.id).order("submitted_at", { ascending: false }),
    ]);
    setPayouts((p.data ?? []) as Payout[]);
    setLedger((l.data ?? []) as Ledger[]);
    setForms((f.data ?? []) as TaxForm[]);
  }
  useEffect(() => { load(); /* eslint-disable-next-line */ }, [user?.id]);

  async function submitForm() {
    if (!user) return;
    if (form.tax_id_last4 && !/^\d{4}$/.test(form.tax_id_last4)) return toast.error("Enter last 4 digits");
    setBusy(true);
    const { error } = await supabase.from("developer_tax_forms").insert({ ...form, developer_id: user.id });
    setBusy(false);
    if (error) return toast.error(error.message);
    toast.success("Tax form submitted for review");
    setForm({ form_type: "W-9", tax_id_last4: "", country: "US", legal_name: "", business_name: "" });
    load();
  }

  const totalPaid = payouts.filter((p) => p.status === "paid").reduce((s, p) => s + p.amount_cents, 0);
  const totalPending = payouts.filter((p) => p.status === "pending").reduce((s, p) => s + p.amount_cents, 0);
  const activeForm = forms.find((f) => f.status === "approved");

  return (
    <div className="container mx-auto py-8 space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Developer payouts</h1>
        <p className="text-muted-foreground">Earnings, revenue-share ledger, and tax forms.</p>
      </div>

      {!activeForm && (
        <Card className="border-yellow-500/50 bg-yellow-500/5">
          <CardHeader><CardTitle className="text-base">Tax form required before payout</CardTitle></CardHeader>
          <CardContent><p className="text-sm">Submit a valid tax form under the "Tax forms" tab to enable payouts.</p></CardContent>
        </Card>
      )}

      <div className="grid gap-4 md:grid-cols-3">
        <Card><CardHeader><CardDescription>Paid to date</CardDescription><CardTitle>{fmt(totalPaid)}</CardTitle></CardHeader></Card>
        <Card><CardHeader><CardDescription>Pending</CardDescription><CardTitle>{fmt(totalPending)}</CardTitle></CardHeader></Card>
        <Card><CardHeader><CardDescription>Tax form</CardDescription><CardTitle className="text-base">{activeForm ? activeForm.form_type : "None on file"}</CardTitle></CardHeader></Card>
      </div>

      <Tabs defaultValue="payouts">
        <TabsList>
          <TabsTrigger value="payouts">Payouts</TabsTrigger>
          <TabsTrigger value="methods">Methods</TabsTrigger>
          <TabsTrigger value="ledger">Ledger</TabsTrigger>
          <TabsTrigger value="tax">Tax forms</TabsTrigger>
        </TabsList>

        <TabsContent value="methods">
          <DeveloperPayoutMethods />
        </TabsContent>

        <TabsContent value="payouts">
          <Card>
            <CardHeader><CardTitle>Payout history</CardTitle></CardHeader>
            <CardContent className="space-y-2">
              {payouts.length === 0 && <p className="text-sm text-muted-foreground">No payouts yet.</p>}
              {payouts.map((p) => (
                <div key={p.id} className="flex items-center justify-between rounded border p-3 text-sm">
                  <div>
                    <div className="font-medium">{fmt(p.amount_cents, p.currency)}</div>
                    <div className="text-xs text-muted-foreground">{new Date(p.created_at).toLocaleDateString()}{p.paid_at ? ` | paid ${new Date(p.paid_at).toLocaleDateString()}` : ""}</div>
                  </div>
                  <Badge variant={p.status === "paid" ? "default" : "secondary"}>{p.status}</Badge>
                </div>
              ))}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="ledger">
          <Card>
            <CardHeader><CardTitle>Revenue-share ledger</CardTitle></CardHeader>
            <CardContent className="space-y-2">
              {ledger.length === 0 && <p className="text-sm text-muted-foreground">No entries.</p>}
              {ledger.map((r) => (
                <div key={r.id} className="flex items-center justify-between rounded border p-3 text-sm">
                  <div>
                    <div className="text-xs text-muted-foreground">{new Date(r.period_start).toLocaleDateString()} - {new Date(r.period_end).toLocaleDateString()}</div>
                    <div>Installs: {r.installs}</div>
                  </div>
                  <div className="text-right">
                    <div>{fmt(r.developer_share_cents)}</div>
                    <div className="text-xs text-muted-foreground">gross {fmt(r.gross_cents)}</div>
                    <Badge variant="outline" className="mt-1">{r.status}</Badge>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="tax">
          <div className="grid gap-4 md:grid-cols-2">
            <Card>
              <CardHeader><CardTitle>Submit a tax form</CardTitle><CardDescription>US developers submit W-9. Non-US submit W-8BEN or W-8BEN-E.</CardDescription></CardHeader>
              <CardContent className="space-y-3">
                <div>
                  <Label>Form type</Label>
                  <Select value={form.form_type} onValueChange={(v) => setForm({ ...form, form_type: v })}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="W-9">W-9 (US)</SelectItem>
                      <SelectItem value="W-8BEN">W-8BEN (individual, non-US)</SelectItem>
                      <SelectItem value="W-8BEN-E">W-8BEN-E (entity, non-US)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div><Label>Legal name</Label><Input value={form.legal_name} onChange={(e) => setForm({ ...form, legal_name: e.target.value })} /></div>
                {form.form_type === "W-8BEN-E" && (
                  <div><Label>Business name</Label><Input value={form.business_name} onChange={(e) => setForm({ ...form, business_name: e.target.value })} /></div>
                )}
                <div className="grid grid-cols-2 gap-2">
                  <div><Label>Country</Label><Input value={form.country} onChange={(e) => setForm({ ...form, country: e.target.value })} /></div>
                  <div><Label>Tax ID last 4</Label><Input maxLength={4} value={form.tax_id_last4} onChange={(e) => setForm({ ...form, tax_id_last4: e.target.value })} /></div>
                </div>
                <Button onClick={submitForm} disabled={busy || !form.legal_name}>
                  {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : "Submit for review"}
                </Button>
              </CardContent>
            </Card>
            <Card>
              <CardHeader><CardTitle>Submitted forms</CardTitle></CardHeader>
              <CardContent className="space-y-2">
                {forms.length === 0 && <p className="text-sm text-muted-foreground">No forms submitted yet.</p>}
                {forms.map((f) => (
                  <div key={f.id} className="rounded border p-3 text-sm">
                    <div className="flex items-center justify-between">
                      <div className="font-medium">{f.form_type}</div>
                      <Badge variant={f.status === "approved" ? "default" : f.status === "rejected" ? "destructive" : "secondary"}>{f.status}</Badge>
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {f.legal_name} | {f.country ?? "-"} | last4 {f.tax_id_last4 ?? "-"} | submitted {new Date(f.submitted_at).toLocaleDateString()}
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
