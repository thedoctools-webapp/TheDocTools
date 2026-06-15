import MarketingPage from "@/components/marketing/MarketingPage";
import { Badge } from "@/components/ui/badge";

const releases = [
  {
    version: "v1.4.0",
    date: "June 12, 2026",
    tag: "Feature",
    title: "2026 redesign and mega menu",
    items: [
      "New brand system with two-color light/dark theme",
      "Mega menu navigation with category browsing",
      "Command palette (Cmd + K) search across all 380+ tools",
      "Mobile-first navigation sheet with category accordion",
    ],
  },
  {
    version: "v1.3.0",
    date: "May 28, 2026",
    tag: "Feature",
    title: "Playground tools expansion",
    items: ["15 new CSS and design playgrounds", "Bezier easing visualizer", "WCAG color pair checker"],
  },
  {
    version: "v1.2.1",
    date: "May 10, 2026",
    tag: "Fix",
    title: "PDF compression accuracy",
    items: ["Better image down-sampling preserves text crispness", "Fixed memory leak on large multi-file batches"],
  },
  {
    version: "v1.2.0",
    date: "April 22, 2026",
    tag: "Feature",
    title: "Developer suite",
    items: ["JSON, YAML, XML, Base64 toolkit", "Hash and HMAC generators", "Regex tester with live highlighting"],
  },
];

const tagColors: Record<string, string> = {
  Feature: "bg-primary/10 text-primary",
  Fix: "bg-emerald-500/10 text-emerald-500",
  Security: "bg-amber-500/10 text-amber-500",
};

export default function Changelog() {
  return (
    <MarketingPage
      title="Changelog | DocTools"
      description="New tools, improvements and fixes shipped to DocTools. Stay up to date with the latest releases."
      eyebrow="What's new"
      heading="Changelog"
      subheading="Every meaningful change to DocTools, in one place."
    >
      <div className="space-y-10">
        {releases.map((r) => (
          <article key={r.version} className="rounded-2xl border bg-card p-6 md:p-8">
            <div className="flex flex-wrap items-center gap-3">
              <span className="font-mono text-sm font-semibold text-foreground">{r.version}</span>
              <span className="text-sm text-muted-foreground">{r.date}</span>
              <Badge variant="secondary" className={tagColors[r.tag] ?? ""}>{r.tag}</Badge>
            </div>
            <h2 className="mt-3 font-display text-xl font-semibold">{r.title}</h2>
            <ul className="mt-4 space-y-2">
              {r.items.map((i) => (
                <li key={i} className="flex gap-2 text-sm text-muted-foreground">
                  <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />
                  <span>{i}</span>
                </li>
              ))}
            </ul>
          </article>
        ))}
      </div>
    </MarketingPage>
  );
}
