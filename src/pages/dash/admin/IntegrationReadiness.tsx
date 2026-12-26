import { analyticsProviders, integrationState } from "@/lib/integrationReadiness";
import { Badge } from "@/components/ui/badge";
import { PageHeading, Panel } from "../dashUi";

export default function IntegrationReadiness() {
  return <>
    <PageHeading title="Analytics integrations" description="Readiness only. No external provider has a verified connection in this project, and no tracking script is activated here." />
    <Panel title="Connection and deployment requirements">
      <p className="text-sm text-muted-foreground">Provider setup requires owner approval. Private credentials stay in approved service connections, never in these fields or public pages. Missing credentials do not stop first-party analytics or public tools.</p>
    </Panel>
    <div className="mt-6 grid gap-4 lg:grid-cols-2">{analyticsProviders.map((p) => <section key={p.id} className="rounded-xl border bg-card p-5">
      <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="font-display text-lg font-semibold">{p.name}</h2><Badge variant="secondary">{integrationState().replace(/_/g, " ")}</Badge></div>
      <p className="mt-3 text-sm">{p.needs}</p><p className="mt-2 text-sm text-muted-foreground">{p.capabilities}</p><p className="mt-3 text-sm text-muted-foreground">{p.limitation}</p>
    </section>)}</div>
    <div className="mt-6"><Panel title="First-party analytics and reporting">
      <p className="text-sm text-muted-foreground">Existing tool counters and analytics reports remain available in Analytics. Product tracking uses the existing registered event pipeline. New provider snapshot storage, automatic report schedules and delivery remain unimplemented and require reviewed Cloud changes.</p>
    </Panel></div>
  </>;
}