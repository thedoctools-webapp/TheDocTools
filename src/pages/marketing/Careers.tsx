import MarketingPage from "@/components/marketing/MarketingPage";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { MapPin } from "lucide-react";

const roles = [
  { title: "Senior Frontend Engineer", location: "Remote | Worldwide", type: "Full-time" },
  { title: "WebAssembly Engineer", location: "Remote | EU / US", type: "Full-time" },
  { title: "Product Designer", location: "Remote | Worldwide", type: "Full-time" },
  { title: "Developer Advocate", location: "Remote | Americas", type: "Full-time" },
];

const perks = [
  "Fully remote, async-first",
  "Generous equity",
  "Top-tier hardware budget",
  "30+ days paid leave",
  "Learning and conference budget",
  "Health and wellness stipend",
];

export default function Careers() {
  return (
    <MarketingPage
      title="Careers | DocTools"
      description="Help us build the world's most trusted browser-based toolkit. Open roles at DocTools."
      eyebrow="Careers"
      heading="Build the open web with us"
      subheading="We are a small remote team obsessed with privacy, performance and great craftsmanship."
    >
      <h2 className="font-display text-2xl font-semibold">Open roles</h2>
      <div className="mt-4 space-y-3">
        {roles.map((r) => (
          <Card key={r.title} className="border-border/60">
            <CardContent className="flex flex-col gap-3 p-5 md:flex-row md:items-center md:justify-between">
              <div>
                <h3 className="font-semibold">{r.title}</h3>
                <div className="mt-1 flex items-center gap-3 text-sm text-muted-foreground">
                  <span className="flex items-center gap-1"><MapPin className="h-3.5 w-3.5" /> {r.location}</span>
                  <Badge variant="secondary">{r.type}</Badge>
                </div>
              </div>
              <Button variant="outline" size="sm">Apply</Button>
            </CardContent>
          </Card>
        ))}
      </div>
      <h2 className="mt-12 font-display text-2xl font-semibold">Why DocTools</h2>
      <ul className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
        {perks.map((p) => (
          <li key={p} className="flex items-center gap-2 rounded-lg border bg-card p-4 text-sm">
            <span className="h-1.5 w-1.5 rounded-full bg-primary" />
            {p}
          </li>
        ))}
      </ul>
    </MarketingPage>
  );
}
