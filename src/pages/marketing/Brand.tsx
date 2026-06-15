import MarketingPage from "@/components/marketing/MarketingPage";
import { Card, CardContent } from "@/components/ui/card";

const swatches = [
  { name: "Primary", className: "bg-primary", text: "text-primary-foreground", token: "--primary" },
  { name: "Foreground", className: "bg-foreground", text: "text-background", token: "--foreground" },
  { name: "Background", className: "bg-background border", text: "text-foreground", token: "--background" },
  { name: "Muted", className: "bg-muted", text: "text-muted-foreground", token: "--muted" },
];

export default function Brand() {
  return (
    <MarketingPage
      title="Brand | DocTools"
      description="DocTools brand guidelines: typography, color, logo usage and voice."
      eyebrow="Brand"
      heading="Brand guidelines"
      subheading="How to use the DocTools name, logo and visual system."
    >
      <h2 className="font-display text-2xl font-semibold">Color</h2>
      <p className="mt-2 text-muted-foreground">A focused two-color system in light and dark.</p>
      <div className="mt-4 grid grid-cols-2 gap-4 md:grid-cols-4">
        {swatches.map((s) => (
          <Card key={s.name} className="overflow-hidden border-border/60">
            <div className={`flex h-28 items-end p-4 ${s.className} ${s.text}`}>
              <span className="font-mono text-xs">{s.token}</span>
            </div>
            <CardContent className="p-3">
              <p className="text-sm font-medium">{s.name}</p>
            </CardContent>
          </Card>
        ))}
      </div>
      <h2 className="mt-12 font-display text-2xl font-semibold">Typography</h2>
      <Card className="mt-4 border-border/60">
        <CardContent className="space-y-4 p-6">
          <div>
            <p className="text-xs uppercase tracking-wider text-muted-foreground">Display | Space Grotesk</p>
            <p className="mt-1 font-display text-4xl font-bold">The quick brown fox.</p>
          </div>
          <div>
            <p className="text-xs uppercase tracking-wider text-muted-foreground">Body | Inter</p>
            <p className="mt-1 text-lg">The quick brown fox jumps over the lazy dog.</p>
          </div>
        </CardContent>
      </Card>
      <h2 className="mt-12 font-display text-2xl font-semibold">Voice</h2>
      <ul className="mt-4 space-y-2 text-muted-foreground">
        <li>| Clear, direct, never patronizing.</li>
        <li>| Confident about privacy and performance, without bragging.</li>
        <li>| Avoid jargon when a plain word works.</li>
        <li>| Use sentence case for headlines. Use pipes or hyphens, never em-dashes.</li>
      </ul>
    </MarketingPage>
  );
}
