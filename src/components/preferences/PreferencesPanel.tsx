// Wave M - Preferences UI. Drops into the Settings page to give users
// full control over accent color, density, and motion. Live-updates via
// PreferencesContext so changes take effect without a reload.
import { Check, Monitor, Sparkles } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  usePreferences,
  type AccentKey,
  type DensityKey,
  type MotionKey,
} from "@/contexts/PreferencesContext";

const ACCENTS: { key: AccentKey; label: string; swatch: string }[] = [
  { key: "blue", label: "Signal Blue", swatch: "hsl(217 91% 60%)" },
  { key: "violet", label: "Violet", swatch: "hsl(262 83% 62%)" },
  { key: "emerald", label: "Emerald", swatch: "hsl(158 64% 45%)" },
  { key: "rose", label: "Rose", swatch: "hsl(346 77% 55%)" },
  { key: "amber", label: "Amber", swatch: "hsl(38 92% 50%)" },
];

const DENSITIES: { key: DensityKey; label: string; hint: string }[] = [
  { key: "comfortable", label: "Comfortable", hint: "Roomy spacing, default" },
  { key: "cozy", label: "Cozy", hint: "Slightly tighter" },
  { key: "compact", label: "Compact", hint: "Dense, for power users" },
];

const MOTIONS: { key: MotionKey; label: string; hint: string }[] = [
  { key: "system", label: "Follow system", hint: "Respect OS preference" },
  { key: "reduced", label: "Reduce motion", hint: "Minimize animation" },
];

function Row({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: React.ReactNode;
}) {
  return (
    <div className="grid gap-3 border-t pt-6 first:border-t-0 first:pt-0 sm:grid-cols-[220px_1fr]">
      <div className="space-y-1">
        <h3 className="text-sm font-semibold text-foreground">{title}</h3>
        <p className="text-xs text-muted-foreground">{description}</p>
      </div>
      {children}
    </div>
  );
}

export function PreferencesPanel({ className }: { className?: string }) {
  const { accent, density, motion, setAccent, setDensity, setMotion, reset } = usePreferences();

  return (
    <Card elevation="surface" className={cn("space-y-6 p-6", className)}>
      <header className="flex items-start justify-between gap-3">
        <div className="space-y-1">
          <h2 className="font-display text-lg font-semibold tracking-tight text-foreground">
            Interface
          </h2>
          <p className="text-sm text-muted-foreground">
            Personalize how DocTools looks and behaves. Saved to this device.
          </p>
        </div>
        <Button variant="ghost" size="sm" onClick={reset}>
          Reset
        </Button>
      </header>

      <Row title="Accent color" description="Highlights primary buttons and links.">
        <div className="flex flex-wrap gap-2">
          {ACCENTS.map((a) => {
            const active = accent === a.key;
            return (
              <button
                key={a.key}
                type="button"
                onClick={() => setAccent(a.key)}
                aria-pressed={active}
                aria-label={a.label}
                className={cn(
                  "group relative flex h-10 w-10 items-center justify-center rounded-full border transition-transform hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
                  active ? "border-foreground" : "border-border",
                )}
                style={{ backgroundColor: a.swatch }}
              >
                {active ? (
                  <Check className="h-4 w-4 text-white drop-shadow" aria-hidden="true" />
                ) : null}
                <span className="sr-only">{a.label}</span>
              </button>
            );
          })}
        </div>
      </Row>

      <Row title="Density" description="Controls whitespace across the app.">
        <div className="flex flex-wrap gap-2">
          {DENSITIES.map((d) => {
            const active = density === d.key;
            return (
              <button
                key={d.key}
                type="button"
                onClick={() => setDensity(d.key)}
                aria-pressed={active}
                className={cn(
                  "flex flex-col items-start rounded-lg border px-3 py-2 text-left text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  active
                    ? "border-primary bg-primary/5 text-foreground"
                    : "border-border text-muted-foreground hover:border-primary/50 hover:text-foreground",
                )}
              >
                <span className="font-medium">{d.label}</span>
                <span className="text-[11px] text-muted-foreground">{d.hint}</span>
              </button>
            );
          })}
        </div>
      </Row>

      <Row title="Motion" description="Reduce animation for a calmer interface.">
        <div className="flex flex-wrap gap-2">
          {MOTIONS.map((m) => {
            const active = motion === m.key;
            const Icon = m.key === "system" ? Monitor : Sparkles;
            return (
              <button
                key={m.key}
                type="button"
                onClick={() => setMotion(m.key)}
                aria-pressed={active}
                className={cn(
                  "flex items-center gap-2 rounded-lg border px-3 py-2 text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  active
                    ? "border-primary bg-primary/5 text-foreground"
                    : "border-border text-muted-foreground hover:border-primary/50 hover:text-foreground",
                )}
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
                <span className="font-medium">{m.label}</span>
                <span className="text-[11px] text-muted-foreground">{m.hint}</span>
              </button>
            );
          })}
        </div>
      </Row>
    </Card>
  );
}

export default PreferencesPanel;
