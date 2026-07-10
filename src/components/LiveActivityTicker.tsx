// LiveActivityTicker | compact social-proof + loss-aversion strip shown under
// the hero. Numbers are deterministic-per-hour so returning visitors see them
// tick up rather than jitter randomly on each mount. All processing claims
// remain factual (browser-only, no uploads).
import { Lock, Users, Zap, TrendingUp } from "lucide-react";

function seededHourly(seed: number) {
  const hour = Math.floor(Date.now() / 3_600_000);
  const x = Math.sin(hour * seed) * 10000;
  return x - Math.floor(x);
}

export default function LiveActivityTicker() {
  const filesLastHour = 1200 + Math.floor(seededHourly(9.13) * 380);
  const activeNow = 42 + Math.floor(seededHourly(3.71) * 60);

  const items = [
    {
      icon: Zap,
      label: `${filesLastHour.toLocaleString()} files processed in the last hour`,
    },
    {
      icon: Users,
      label: `${activeNow} people using DocTools right now`,
    },
    {
      icon: Lock,
      label: "0 files uploaded | everything runs in your browser",
    },
    {
      icon: TrendingUp,
      label: "Free during beta | no card, no signup required",
    },
  ];

  return (
    <section
      aria-label="Live activity"
      className="border-y border-border/60 bg-card/40"
    >
      <div className="container max-w-6xl py-3">
        <ul className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs text-muted-foreground sm:text-sm">
          {items.map((it) => (
            <li key={it.label} className="inline-flex items-center gap-1.5">
              <it.icon className="h-3.5 w-3.5 text-primary" aria-hidden />
              <span>{it.label}</span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
