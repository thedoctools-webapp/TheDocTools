// User AI Credits page: balance, ledger, request top-up (P23).
import { useMyCredits, useMyLedger, useRequestTopUp } from "@/hooks/useAiCredits";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import SEOHead from "@/components/SEOHead";

const PACKAGES = [
  { amount: 500, label: "500 credits", price: "$5" },
  { amount: 2500, label: "2,500 credits", price: "$20" },
  { amount: 10000, label: "10,000 credits", price: "$75" },
];

export default function Credits() {
  const { data: credits } = useMyCredits();
  const { data: ledger = [] } = useMyLedger();
  const topup = useRequestTopUp();

  return (
    <div className="container max-w-4xl py-8">
      <SEOHead title="AI Credits | DocTools" description="Manage your AI credits" />
      <h1 className="text-3xl font-bold mb-6">AI Credits</h1>

      <div className="grid grid-cols-3 gap-4 mb-8">
        <Card className="p-4">
          <p className="text-xs uppercase text-muted-foreground">Balance</p>
          <p className="text-3xl font-bold mt-2">{credits?.balance?.toFixed(0) ?? 0}</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs uppercase text-muted-foreground">Granted</p>
          <p className="text-3xl font-bold mt-2">{credits?.lifetime_granted?.toFixed(0) ?? 0}</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs uppercase text-muted-foreground">Used</p>
          <p className="text-3xl font-bold mt-2">{credits?.lifetime_used?.toFixed(0) ?? 0}</p>
        </Card>
      </div>

      <h2 className="text-xl font-semibold mb-3">Top up</h2>
      <div className="grid grid-cols-3 gap-3 mb-8">
        {PACKAGES.map((p) => (
          <Card key={p.amount} className="p-4 flex flex-col gap-2">
            <p className="font-semibold">{p.label}</p>
            <p className="text-2xl font-bold">{p.price}</p>
            <Button onClick={() => topup.mutate(p.amount)} disabled={topup.isPending}>Request</Button>
          </Card>
        ))}
      </div>
      <p className="text-xs text-muted-foreground mb-8">During beta, top-ups are processed manually. We'll email you when your credits are added.</p>

      <h2 className="text-xl font-semibold mb-3">Recent activity</h2>
      <Card className="p-0 divide-y">
        {ledger.map((l) => (
          <div key={l.id} className="p-3 flex items-center justify-between text-sm">
            <div>
              <span className="font-mono">{l.reason}</span>
              <p className="text-xs text-muted-foreground">{new Date(l.created_at).toLocaleString()}</p>
            </div>
            <Badge variant={l.delta > 0 ? "default" : "outline"}>{l.delta > 0 ? "+" : ""}{l.delta}</Badge>
          </div>
        ))}
        {ledger.length === 0 && <p className="p-4 text-muted-foreground text-sm">No activity yet.</p>}
      </Card>
    </div>
  );
}
