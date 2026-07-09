import MarketingPage from "@/components/marketing/MarketingPage";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

const lanes = [
  {
    title: "Now",
    color: "bg-primary/10 text-primary",
    items: [
      { name: "2026 design refresh", desc: "New brand system, mega menu, command palette" },
      { name: "Marketing pages", desc: "About, contact, changelog, roadmap, status, legal" },
      { name: "Accessibility audit", desc: "WCAG 2.2 AA across every tool" },
    ],
  },
  {
    title: "Next",
    color: "bg-warning-subtle text-warning",
    items: [
      { name: "Workspaces", desc: "Save tool presets and recent files into named workspaces" },
      { name: "Team sharing", desc: "Share tool links with private team settings" },
      { name: "Browser extension", desc: "Right-click any file to open in DocTools" },
    ],
  },
  {
    title: "Later",
    color: "bg-muted text-muted-foreground",
    items: [
      { name: "Self-hosted edition", desc: "Run DocTools behind your firewall" },
      { name: "API access", desc: "Programmatic batch processing for power users" },
      { name: "Mobile apps", desc: "Native iOS and Android wrappers" },
    ],
  },
];

export default function Roadmap() {
  return (
    <MarketingPage
      title="Roadmap | DocTools"
      description="See what we are building next at DocTools. Public roadmap with now, next and later lanes."
      eyebrow="Public roadmap"
      heading="What we are building."
      subheading="A transparent look at where DocTools is going. Have a request? Open an issue or email us."
    >
      <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
        {lanes.map((lane) => (
          <div key={lane.title}>
            <Badge className={`mb-4 ${lane.color}`} variant="secondary">{lane.title}</Badge>
            <div className="space-y-3">
              {lane.items.map((i) => (
                <Card key={i.name} className="border-border/60">
                  <CardContent className="p-4">
                    <h3 className="font-semibold">{i.name}</h3>
                    <p className="mt-1 text-sm text-muted-foreground">{i.desc}</p>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        ))}
      </div>
    </MarketingPage>
  );
}
