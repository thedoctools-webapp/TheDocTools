import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { Loader2, Plus, Star, Trash2 } from "lucide-react";

interface Method {
  id: string;
  kind: string;
  label: string;
  details: Record<string, string>;
  is_default: boolean;
  verified: boolean;
  created_at: string;
}

const KINDS = [
  { value: "bank", label: "Bank transfer", fields: ["account_holder", "bank_name", "iban_or_account", "swift_or_routing"] },
  { value: "paypal", label: "PayPal", fields: ["paypal_email"] },
  { value: "wise", label: "Wise", fields: ["wise_email"] },
  { value: "crypto", label: "Crypto wallet", fields: ["network", "wallet_address"] },
  { value: "manual", label: "Other / manual", fields: ["instructions"] },
];

export default function DeveloperPayoutMethods() {
  const { user } = useAuth();
  const [methods, setMethods] = useState<Method[]>([]);
  const [loading, setLoading] = useState(true);
  const [showNew, setShowNew] = useState(false);
  const [kind, setKind] = useState("bank");
  const [label, setLabel] = useState("");
  const [details, setDetails] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  async function load() {
    if (!user) return setLoading(false);
    const { data, error } = await supabase
      .from("developer_payout_methods")
      .select("*")
      .eq("developer_id", user.id)
      .order("is_default", { ascending: false });
    if (error) toast.error(error.message);
    setMethods((data as Method[]) ?? []);
    setLoading(false);
  }
  useEffect(() => {
    load(); /* eslint-disable-next-line */
  }, [user?.id]);

  const currentKind = KINDS.find((k) => k.value === kind)!;

  async function save() {
    if (!user) return;
    if (!label.trim()) return toast.error("Add a label to identify this payout method.");
    setBusy(true);
    const { error } = await supabase.from("developer_payout_methods").insert({
      developer_id: user.id,
      kind,
      label,
      details,
      is_default: methods.length === 0,
    });
    setBusy(false);
    if (error) return toast.error(error.message);
    toast.success("Payout method saved");
    setShowNew(false);
    setLabel("");
    setDetails({});
    load();
  }

  async function makeDefault(m: Method) {
    if (!user) return;
    await supabase.from("developer_payout_methods").update({ is_default: false }).eq("developer_id", user.id);
    await supabase.from("developer_payout_methods").update({ is_default: true }).eq("id", m.id);
    load();
  }
  async function remove(m: Method) {
    if (!confirm("Remove this payout method?")) return;
    const { error } = await supabase.from("developer_payout_methods").delete().eq("id", m.id);
    if (error) return toast.error(error.message);
    load();
  }

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0">
        <div>
          <CardTitle>Payout methods</CardTitle>
          <CardDescription>
            Off-platform payouts. Add where you'd like DocTools to send your revenue share manually each period.
          </CardDescription>
        </div>
        <Button size="sm" onClick={() => setShowNew((s) => !s)}>
          <Plus className="h-4 w-4 mr-1" /> Add
        </Button>
      </CardHeader>
      <CardContent className="space-y-4">
        {loading ? (
          <div className="flex justify-center py-6">
            <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
          </div>
        ) : methods.length === 0 && !showNew ? (
          <p className="text-sm text-muted-foreground">No payout methods yet.</p>
        ) : (
          <div className="space-y-2">
            {methods.map((m) => (
              <div key={m.id} className="flex items-center justify-between rounded border border-border/60 p-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-medium">{m.label}</span>
                    <Badge variant="outline" className="capitalize">
                      {m.kind}
                    </Badge>
                    {m.is_default && <Badge className="gap-1"><Star className="h-3 w-3" /> Default</Badge>}
                    {m.verified && <Badge variant="secondary">Verified</Badge>}
                  </div>
                  <div className="text-xs text-muted-foreground mt-1">
                    {Object.entries(m.details ?? {})
                      .map(([k, v]) => `${k}: ${maskValue(k, v)}`)
                      .join(" | ")}
                  </div>
                </div>
                <div className="flex gap-2">
                  {!m.is_default && (
                    <Button size="sm" variant="outline" onClick={() => makeDefault(m)}>
                      Set default
                    </Button>
                  )}
                  <Button size="sm" variant="ghost" onClick={() => remove(m)}>
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}

        {showNew && (
          <div className="rounded border border-dashed border-border p-4 space-y-3">
            <div className="grid md:grid-cols-2 gap-3">
              <div>
                <Label>Method type</Label>
                <Select value={kind} onValueChange={setKind}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {KINDS.map((k) => (
                      <SelectItem key={k.value} value={k.value}>
                        {k.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Label</Label>
                <Input value={label} onChange={(e) => setLabel(e.target.value)} placeholder="e.g. Primary bank" />
              </div>
            </div>
            <div className="grid md:grid-cols-2 gap-3">
              {currentKind.fields.map((f) => (
                <div key={f}>
                  <Label className="capitalize">{f.replace(/_/g, " ")}</Label>
                  <Input
                    value={details[f] ?? ""}
                    onChange={(e) => setDetails({ ...details, [f]: e.target.value })}
                  />
                </div>
              ))}
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setShowNew(false)}>
                Cancel
              </Button>
              <Button onClick={save} disabled={busy}>
                {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : "Save method"}
              </Button>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function maskValue(key: string, v: string) {
  if (!v) return "-";
  if (/account|iban|wallet|routing|swift/i.test(key)) {
    return v.length > 4 ? `${"*".repeat(Math.max(0, v.length - 4))}${v.slice(-4)}` : v;
  }
  return v;
}
