// /internal/design | Design System Gallery
// Renders every token and component state on one screen. Use it as a
// visual-regression harness when tuning tokens or refactoring primitives.
import { Helmet } from "react-helmet-async";
import { Link } from "react-router-dom";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogTrigger, DialogFooter,
} from "@/components/ui/dialog";
import { toast } from "sonner";
import EmptyState from "@/components/states/EmptyState";
import ErrorState from "@/components/states/ErrorState";
import LoadingState from "@/components/states/LoadingState";
import { Sparkles, ArrowRight, Check, X, Plus } from "lucide-react";

const TYPE_SCALE = [
  { name: "display", size: "3rem",       label: "Display",   sample: "The quiet productivity surface" },
  { name: "title-1", size: "2rem",       label: "Title 1",   sample: "One canvas, many tools" },
  { name: "title-2", size: "1.5rem",     label: "Title 2",   sample: "Local-first by design" },
  { name: "title-3", size: "1.25rem",    label: "Title 3",   sample: "Nothing ever leaves your browser" },
  { name: "callout", size: "1.0625rem",  label: "Callout",   sample: "Drop a file to begin" },
  { name: "body",    size: "0.9375rem",  label: "Body",      sample: "Fifteen pixel body copy sets the reading rhythm." },
  { name: "footnote",size: "0.75rem",    label: "Footnote",  sample: "Twelve pixel supporting text" },
  { name: "caption", size: "0.6875rem",  label: "Caption",   sample: "Eleven pixel caption" },
];

const SPACE_SCALE = [
  ["1", "0.25rem", 4], ["2", "0.5rem", 8], ["3", "0.75rem", 12], ["4", "1rem", 16],
  ["5", "1.25rem", 20], ["6", "1.5rem", 24], ["8", "2rem", 32], ["10", "2.5rem", 40],
  ["12", "3rem", 48], ["16", "4rem", 64],
] as const;

const ROLE_COLORS = [
  { name: "document",    var: "--role-document",    hint: "PDFs, docs" },
  { name: "image",       var: "--role-image",       hint: "Images" },
  { name: "text",        var: "--role-text",        hint: "Text tools" },
  { name: "data",        var: "--role-data",        hint: "Sheets, data" },
  { name: "dev",         var: "--role-dev",         hint: "Developer" },
  { name: "productivity",var: "--role-productivity",hint: "Productivity" },
];

const SEMANTIC_COLORS = [
  "background", "foreground", "card", "muted", "muted-foreground",
  "primary", "primary-foreground", "border", "ring", "destructive",
];

const RADII = [
  ["sm", "0.5rem"], ["md", "0.75rem"], ["lg", "1rem"], ["xl", "1.5rem"], ["full", "9999px"],
] as const;

const SHADOWS = ["xs", "soft", "elevated", "floating", "glow"] as const;

function Section({ id, title, subtitle, children }: { id: string; title: string; subtitle?: string; children: React.ReactNode }) {
  return (
    <section id={id} className="scroll-mt-20 border-t border-border/50 py-12">
      <header className="mb-6">
        <h2 className="font-display text-2xl font-semibold tracking-tight">{title}</h2>
        {subtitle && <p className="mt-1 text-sm text-muted-foreground">{subtitle}</p>}
      </header>
      {children}
    </section>
  );
}

const NAV = [
  ["type", "Typography"], ["space", "Spacing"], ["color", "Color"], ["radius", "Radius"],
  ["shadow", "Elevation"], ["motion", "Motion"], ["button", "Button"], ["input", "Input"],
  ["card", "Card"], ["badge", "Badge"], ["dialog", "Dialog & Toast"], ["states", "States"],
];

export default function InternalDesign() {
  const [dialogOpen, setDialogOpen] = useState(false);

  return (
    <div className="min-h-dvh bg-background text-foreground">
      <Helmet>
        <title>Design System | DocTools</title>
        <meta name="robots" content="noindex, nofollow" />
      </Helmet>

      <div className="mx-auto max-w-6xl px-6 py-10">
        <header className="mb-10 flex items-start justify-between gap-6">
          <div>
            <p className="text-xs uppercase tracking-[0.14em] text-muted-foreground mb-2">Internal</p>
            <h1 className="font-display text-4xl font-semibold tracking-tight">Design System</h1>
            <p className="mt-2 max-w-xl text-sm text-muted-foreground">
              Every token and component state on one screen. Use as a visual regression harness when tuning tokens or refactoring primitives.
            </p>
          </div>
          <Button asChild variant="outline"><Link to="/">Back home</Link></Button>
        </header>

        {/* Anchor nav */}
        <nav className="mb-8 flex flex-wrap gap-2 rounded-xl border bg-card/40 p-2 backdrop-blur-sm">
          {NAV.map(([id, label]) => (
            <a
              key={id}
              href={`#${id}`}
              className="rounded-lg px-3 py-1.5 text-xs font-medium text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
            >
              {label}
            </a>
          ))}
        </nav>

        {/* TYPOGRAPHY */}
        <Section id="type" title="Typography" subtitle="Space Grotesk display, Inter body. 8-step scale.">
          <div className="rounded-xl border divide-y">
            {TYPE_SCALE.map((t) => (
              <div key={t.name} className="grid grid-cols-[110px_80px_1fr] items-baseline gap-6 px-5 py-4">
                <span className="text-[11px] uppercase tracking-wider text-muted-foreground">{t.label}</span>
                <span className="font-mono text-[11px] text-muted-foreground">{t.size}</span>
                <span
                  className={t.name === "display" || t.name.startsWith("title") ? "font-display font-semibold tracking-tight" : ""}
                  style={{ fontSize: t.size, lineHeight: 1.2 }}
                >
                  {t.sample}
                </span>
              </div>
            ))}
          </div>
        </Section>

        {/* SPACING */}
        <Section id="space" title="Spacing" subtitle="4pt base, 8pt for layout rhythm.">
          <div className="rounded-xl border p-6 space-y-3">
            {SPACE_SCALE.map(([name, rem, px]) => (
              <div key={name} className="flex items-center gap-4">
                <span className="w-14 font-mono text-xs text-muted-foreground">--space-{name}</span>
                <span className="w-20 font-mono text-xs text-muted-foreground">{px}px</span>
                <div className="h-3 rounded-sm bg-primary/70" style={{ width: rem }} />
              </div>
            ))}
          </div>
        </Section>

        {/* COLOR */}
        <Section id="color" title="Color" subtitle="Semantic + role tokens. All hsl(var(--...)).">
          <h3 className="mb-3 text-xs uppercase tracking-wider text-muted-foreground">Semantic</h3>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3 mb-8">
            {SEMANTIC_COLORS.map((c) => (
              <div key={c} className="rounded-xl border overflow-hidden">
                <div className="h-16" style={{ background: `hsl(var(--${c}))` }} />
                <div className="p-2.5 text-[11px]">
                  <div className="font-medium">{c}</div>
                  <div className="font-mono text-muted-foreground">--{c}</div>
                </div>
              </div>
            ))}
          </div>

          <h3 className="mb-3 text-xs uppercase tracking-wider text-muted-foreground">Role</h3>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-3">
            {ROLE_COLORS.map((c) => (
              <div key={c.name} className="rounded-xl border overflow-hidden">
                <div className="h-16" style={{ background: `hsl(var(${c.var}))` }} />
                <div className="p-2.5 text-[11px]">
                  <div className="font-medium capitalize">{c.name}</div>
                  <div className="text-muted-foreground">{c.hint}</div>
                </div>
              </div>
            ))}
          </div>
        </Section>

        {/* RADIUS */}
        <Section id="radius" title="Radius">
          <div className="flex flex-wrap gap-6">
            {RADII.map(([name, val]) => (
              <div key={name} className="flex flex-col items-center gap-2">
                <div className="h-16 w-16 border bg-muted/40" style={{ borderRadius: val }} />
                <div className="text-[11px] text-muted-foreground font-mono">{name} · {val}</div>
              </div>
            ))}
          </div>
        </Section>

        {/* SHADOW */}
        <Section id="shadow" title="Elevation">
          <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
            {SHADOWS.map((s) => (
              <div key={s} className={`rounded-xl border bg-card h-24 grid place-items-center text-xs text-muted-foreground shadow-${s}`}>
                shadow-{s}
              </div>
            ))}
          </div>
        </Section>

        {/* MOTION */}
        <Section id="motion" title="Motion" subtitle="Single easing token: --ease-apple.">
          <div className="rounded-xl border p-6 space-y-4 text-sm">
            <div className="flex items-center gap-4">
              <span className="font-mono text-xs text-muted-foreground w-32">--ease-apple</span>
              <code className="text-xs">cubic-bezier(0.32, 0.72, 0, 1)</code>
            </div>
            <div className="flex items-center gap-4">
              <span className="font-mono text-xs text-muted-foreground w-32">--duration-fast</span>
              <code className="text-xs">150ms</code>
            </div>
            <div className="flex items-center gap-4">
              <span className="font-mono text-xs text-muted-foreground w-32">--duration-base</span>
              <code className="text-xs">220ms</code>
            </div>
            <div className="flex items-center gap-4">
              <span className="font-mono text-xs text-muted-foreground w-32">--duration-slow</span>
              <code className="text-xs">320ms</code>
            </div>
            <div className="pt-3 border-t">
              <p className="text-xs text-muted-foreground mb-2">Hover the tile | Apple spring press.</p>
              <button className="h-12 w-40 rounded-xl bg-primary text-primary-foreground text-sm font-medium transition-transform duration-150 [transition-timing-function:cubic-bezier(0.32,0.72,0,1)] active:scale-[0.98] motion-reduce:transition-none">
                Press me
              </button>
            </div>
          </div>
        </Section>

        {/* BUTTON */}
        <Section id="button" title="Button">
          <div className="rounded-xl border p-6 space-y-6">
            <Row label="Variants">
              <Button>Default</Button>
              <Button variant="secondary">Secondary</Button>
              <Button variant="outline">Outline</Button>
              <Button variant="ghost">Ghost</Button>
              <Button variant="destructive">Destructive</Button>
              <Button variant="link">Link</Button>
            </Row>
            <Row label="Sizes">
              <Button size="sm">Small</Button>
              <Button size="default">Default</Button>
              <Button size="lg">Large</Button>
              <Button size="icon" aria-label="Add"><Plus /></Button>
              <Button size="touch" aria-label="Add touch"><Plus /></Button>
            </Row>
            <Row label="States">
              <Button>Idle</Button>
              <Button disabled>Disabled</Button>
              <Button className="gap-2"><Sparkles /> With icon</Button>
              <Button className="gap-2">Continue <ArrowRight /></Button>
            </Row>
          </div>
        </Section>

        {/* INPUT */}
        <Section id="input" title="Input">
          <div className="rounded-xl border p-6 grid gap-4 max-w-md">
            <Input placeholder="Idle input" />
            <Input placeholder="Autofocused" autoFocus />
            <Input placeholder="Disabled" disabled />
            <Input type="email" placeholder="you@example.com" />
          </div>
        </Section>

        {/* CARD */}
        <Section id="card" title="Card">
          <div className="grid gap-4 md:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>Standard card</CardTitle>
                <CardDescription>rounded-xl · shadow-xs · border</CardDescription>
              </CardHeader>
              <CardContent className="text-sm text-muted-foreground">
                Cards should defer to content. No gradient fills, no backdrop blur unless behind translucent context.
              </CardContent>
              <CardFooter>
                <Button size="sm">Primary action</Button>
              </CardFooter>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle>Quiet card</CardTitle>
                <CardDescription>Same primitive, muted CTA.</CardDescription>
              </CardHeader>
              <CardContent className="text-sm text-muted-foreground">
                Consistency wins: never one-off `bg-card/50 backdrop-blur` on the surface.
              </CardContent>
              <CardFooter className="gap-2">
                <Button size="sm" variant="outline">Cancel</Button>
                <Button size="sm" variant="ghost">Learn more</Button>
              </CardFooter>
            </Card>
          </div>
        </Section>

        {/* BADGE */}
        <Section id="badge" title="Badge">
          <Row label="Variants">
            <Badge>Default</Badge>
            <Badge variant="secondary">Secondary</Badge>
            <Badge variant="outline">Outline</Badge>
            <Badge variant="destructive">Destructive</Badge>
          </Row>
        </Section>

        {/* DIALOG & TOAST */}
        <Section id="dialog" title="Dialog & Toast" subtitle="Apple-spring scale 0.96→1 · sonner bottom-right, 3.6s dwell.">
          <div className="flex flex-wrap gap-3">
            <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
              <DialogTrigger asChild><Button>Open dialog</Button></DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Sample dialog</DialogTitle>
                  <DialogDescription>
                    Scales in with Apple spring easing, 260ms, no top-slide fight.
                  </DialogDescription>
                </DialogHeader>
                <DialogFooter>
                  <Button variant="outline" onClick={() => setDialogOpen(false)}>Cancel</Button>
                  <Button onClick={() => setDialogOpen(false)}>Confirm</Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
            <Button variant="outline" onClick={() => toast("Event created")}>Neutral toast</Button>
            <Button variant="outline" onClick={() => toast.success("Profile updated", { icon: <Check className="h-4 w-4" /> })}>Success toast</Button>
            <Button variant="outline" onClick={() => toast.error("Something went wrong", { icon: <X className="h-4 w-4" /> })}>Error toast</Button>
          </div>
        </Section>

        {/* STATES */}
        <Section id="states" title="Empty · Error · Loading">
          <div className="grid gap-4 md:grid-cols-3">
            <EmptyState title="No results" description="Try a different search term or clear your filters." actionLabel="Clear" onAction={() => {}} />
            <ErrorState correlationId="corr_1a2b3c4d" onRetry={() => {}} />
            <div className="rounded-lg border border-dashed border-border bg-muted/30"><LoadingState label="Loading tools..." /></div>
          </div>
        </Section>

        <footer className="mt-16 border-t pt-6 text-xs text-muted-foreground">
          Design system snapshot · Regenerate this page after every token change.
        </footer>
      </div>
    </div>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[110px_1fr] items-center gap-4">
      <span className="text-xs uppercase tracking-wider text-muted-foreground">{label}</span>
      <div className="flex flex-wrap items-center gap-3">{children}</div>
    </div>
  );
}
