import MarketingPage from "@/components/marketing/MarketingPage";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Download } from "lucide-react";

const assets = [
  { name: "Logo (SVG)", desc: "Primary lockup, vector" },
  { name: "Logo (PNG)", desc: "Transparent, 2x" },
  { name: "Brand colors", desc: "ASE / JSON tokens" },
  { name: "Product screenshots", desc: "Hero shots, light and dark" },
];

const facts = [
  { label: "Founded", value: "2024" },
  { label: "Tools shipped", value: "380+" },
  { label: "Users", value: "50,000+ monthly" },
  { label: "Team", value: "Fully remote" },
];

export default function Press() {
  return (
    <MarketingPage
      title="Press Kit | DocTools"
      description="Logos, screenshots, brand colors and company facts for press and partners."
      eyebrow="Press kit"
      heading="DocTools press kit"
      subheading="Assets, screenshots and quick facts for journalists, bloggers and partners."
    >
      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        {facts.map((f) => (
          <Card key={f.label} className="border-border/60">
            <CardContent className="p-5">
              <p className="text-xs uppercase tracking-wider text-muted-foreground">{f.label}</p>
              <p className="mt-1 font-display text-xl font-bold">{f.value}</p>
            </CardContent>
          </Card>
        ))}
      </div>
      <h2 className="mt-12 font-display text-2xl font-semibold">Downloadable assets</h2>
      <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
        {assets.map((a) => (
          <Card key={a.name} className="border-border/60">
            <CardContent className="flex items-center justify-between p-5">
              <div>
                <h3 className="font-semibold">{a.name}</h3>
                <p className="text-sm text-muted-foreground">{a.desc}</p>
              </div>
              <Button variant="outline" size="sm"><Download className="mr-2 h-4 w-4" /> Download</Button>
            </CardContent>
          </Card>
        ))}
      </div>
      <p className="mt-10 text-sm text-muted-foreground">
        Need something else? Email <a href="mailto:press@doctools.app" className="text-primary hover:underline">press@doctools.app</a>.
      </p>
    </MarketingPage>
  );
}
