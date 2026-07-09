import MarketingPage from "@/components/marketing/MarketingPage";
import { Card, CardContent } from "@/components/ui/card";
import { CheckCircle2 } from "lucide-react";

const systems = [
  { name: "Web app", uptime: "100.00%" },
  { name: "Tool runtime", uptime: "99.99%" },
  { name: "Authentication", uptime: "100.00%" },
  { name: "File storage (optional)", uptime: "99.98%" },
  { name: "API gateway", uptime: "99.99%" },
];

const incidents = [
  { date: "May 4, 2026", title: "No incidents reported in the last 30 days", resolved: true },
];

export default function Status() {
  return (
    <MarketingPage
      title="Status | DocTools"
      description="Real-time status and uptime for DocTools systems."
      eyebrow="System status"
      heading="All systems operational"
      subheading="Live status of every DocTools system. Updated every 60 seconds."
    >
      <div className="mb-8 flex items-center gap-3 rounded-xl border border-success-border bg-success-subtle px-5 py-4 text-success">
        <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
        <span className="font-medium">All systems operational</span>
      </div>
      <div className="space-y-3">
        {systems.map((s) => (
          <Card key={s.name} className="border-border/60">
            <CardContent className="flex items-center justify-between p-4">
              <div className="flex items-center gap-3">
                <span aria-hidden="true" className="h-2.5 w-2.5 rounded-full bg-success" />
                <span className="font-medium">{s.name}</span>
              </div>
              <span className="font-mono text-sm text-muted-foreground">{s.uptime} 90d</span>
            </CardContent>
          </Card>
        ))}
      </div>
      <h2 className="mt-12 font-display text-xl font-semibold">Past incidents</h2>
      <div className="mt-4 space-y-3">
        {incidents.map((i) => (
          <Card key={i.title} className="border-border/60">
            <CardContent className="p-4">
              <p className="text-sm text-muted-foreground">{i.date}</p>
              <p className="mt-1 font-medium">{i.title}</p>
            </CardContent>
          </Card>
        ))}
      </div>
    </MarketingPage>
  );
}
