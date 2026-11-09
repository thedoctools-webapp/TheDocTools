import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import type { DrawOptions, ShapeKind } from "./drawShapes";

// Swatches are colours written into the user's PDF, not app theme colours.
const SWATCHES = [
  { hex: "#e53935", label: "Red" }, { hex: "#1e63d6", label: "Blue" }, { hex: "#2e7d32", label: "Green" },
  { hex: "#f9a825", label: "Yellow" }, { hex: "#111111", label: "Black" },
];
const PAGES: { v: DrawOptions["pages"]; label: string }[] = [
  { v: "first", label: "First page" }, { v: "all", label: "All pages" }, { v: "some", label: "Some pages" },
];

function Preview({ o }: { o: DrawOptions }) {
  // A portrait page 100 x 141; positions are percentages.
  const X = (v: number) => v, Y = (v: number) => (v / 100) * 141;
  const isBox = o.shape === "rectangle" || o.shape === "ellipse";
  const stroke = Math.max(0.6, o.thickness / 4);
  const marker = o.shape === "arrow" || o.shape === "double-arrow";
  return (
    <svg viewBox="0 0 100 141" role="img" aria-label="Preview of where the drawing goes on a page" className="h-44 w-auto self-center rounded-sm border border-border bg-muted/40 sm:self-start">
      <defs>
        <marker id="shape-head" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
          <path d="M0 0 L10 5 L0 10 Z" fill={o.color} />
        </marker>
      </defs>
      {isBox && o.shape === "rectangle" && (
        <rect x={Math.min(X(o.x1), X(o.x2))} y={Math.min(Y(o.y1), Y(o.y2))} width={Math.abs(o.x2 - o.x1)} height={Math.abs(Y(o.y2) - Y(o.y1))}
          fill={o.filled ? o.color : "none"} stroke={o.filled ? "none" : o.color} strokeWidth={stroke} opacity={o.opacity} />
      )}
      {isBox && o.shape === "ellipse" && (
        <ellipse cx={(X(o.x1) + X(o.x2)) / 2} cy={(Y(o.y1) + Y(o.y2)) / 2} rx={Math.abs(o.x2 - o.x1) / 2} ry={Math.abs(Y(o.y2) - Y(o.y1)) / 2}
          fill={o.filled ? o.color : "none"} stroke={o.filled ? "none" : o.color} strokeWidth={stroke} opacity={o.opacity} />
      )}
      {!isBox && (
        <line x1={X(o.x1)} y1={Y(o.y1)} x2={X(o.x2)} y2={Y(o.y2)} stroke={o.color} strokeWidth={stroke} strokeLinecap="round" opacity={o.opacity}
          markerEnd={marker ? "url(#shape-head)" : undefined} markerStart={o.shape === "double-arrow" ? "url(#shape-head)" : undefined} />
      )}
    </svg>
  );
}

function Pct({ id, label, value, onChange }: { id: string; label: string; value: number; onChange: (v: number) => void }) {
  return (
    <div className="space-y-1">
      <Label htmlFor={id}>{label}</Label>
      <Input id={id} className="min-h-11" inputMode="numeric" value={String(value)}
        onChange={(e) => { const v = e.target.value.replace(/\D/g, "").slice(0, 3); onChange(Math.min(100, v ? Number(v) : 0)); }} />
    </div>
  );
}

export function ShapeOptionsPanel({ o, set, kinds }: { o: DrawOptions; set: (o: DrawOptions) => void; kinds: { v: ShapeKind; label: string }[] }) {
  const isBox = o.shape === "rectangle" || o.shape === "ellipse";
  return (
    <div className="space-y-5">
      {kinds.length > 1 && (
        <fieldset className="space-y-2">
          <legend className="text-sm text-foreground">Kind</legend>
          <div className="flex flex-wrap gap-2">
            {kinds.map((k) => (
              <Button key={k.v} type="button" className="min-h-11" aria-pressed={o.shape === k.v} variant={o.shape === k.v ? "default" : "outline"}
                onClick={() => set({ ...o, shape: k.v })}>{k.label}</Button>
            ))}
          </div>
        </fieldset>
      )}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
        <Preview o={o} />
        <div className="grid min-w-0 flex-1 grid-cols-2 gap-3">
          <Pct id="shape-x1" label={isBox ? "Left edge %" : "Start across %"} value={o.x1} onChange={(v) => set({ ...o, x1: v })} />
          <Pct id="shape-y1" label={isBox ? "Top edge %" : "Start down %"} value={o.y1} onChange={(v) => set({ ...o, y1: v })} />
          <Pct id="shape-x2" label={isBox ? "Right edge %" : "End across %"} value={o.x2} onChange={(v) => set({ ...o, x2: v })} />
          <Pct id="shape-y2" label={isBox ? "Bottom edge %" : "End down %"} value={o.y2} onChange={(v) => set({ ...o, y2: v })} />
        </div>
      </div>
      <p className="text-sm text-muted-foreground">Measured from the top-left corner of the page as you see it. 50 is the middle.</p>
      <fieldset className="space-y-2">
        <legend className="text-sm text-foreground">Colour</legend>
        <div className="flex flex-wrap items-center gap-2">
          {SWATCHES.map((s) => (
            <button key={s.hex} type="button" aria-label={s.label} title={s.label} aria-pressed={o.color === s.hex}
              onClick={() => set({ ...o, color: s.hex })}
              className="h-11 w-11 rounded-md border-2 border-border aria-pressed:border-primary aria-pressed:ring-2 aria-pressed:ring-ring"
              style={{ backgroundColor: s.hex }} />
          ))}
          <Label htmlFor="shape-custom" className="flex min-h-11 items-center gap-2">
            <Input id="shape-custom" type="color" className="h-11 w-14 cursor-pointer p-1" value={o.color} onChange={(e) => set({ ...o, color: e.target.value })} />
            Custom
          </Label>
        </div>
      </fieldset>
      {isBox && (
        <div className="flex min-h-11 items-center justify-between gap-3">
          <Label htmlFor="shape-filled">Filled</Label>
          <Switch id="shape-filled" checked={o.filled} onCheckedChange={(v) => set({ ...o, filled: v })} />
        </div>
      )}
      {(!isBox || !o.filled) && (
        <div className="space-y-2">
          <Label htmlFor="shape-thick">Line thickness: {o.thickness} pt</Label>
          <Slider id="shape-thick" min={1} max={20} step={1} value={[o.thickness]} onValueChange={([v]) => set({ ...o, thickness: v })} aria-label="Line thickness" />
        </div>
      )}
      <div className="space-y-2">
        <Label htmlFor="shape-opacity">Opacity: {Math.round(o.opacity * 100)}%</Label>
        <Slider id="shape-opacity" min={10} max={100} step={10} value={[Math.round(o.opacity * 100)]} onValueChange={([v]) => set({ ...o, opacity: v / 100 })} aria-label="Opacity" />
      </div>
      <fieldset className="space-y-2">
        <legend className="text-sm text-foreground">Pages</legend>
        <div className="flex flex-wrap gap-2">
          {PAGES.map((p) => (
            <Button key={p.v} type="button" className="min-h-11" aria-pressed={o.pages === p.v} variant={o.pages === p.v ? "default" : "outline"}
              onClick={() => set({ ...o, pages: p.v })}>{p.label}</Button>
          ))}
        </div>
        {o.pages === "some" && (
          <div className="space-y-1">
            <Label htmlFor="shape-range">Page numbers</Label>
            <Input id="shape-range" className="min-h-11" placeholder="For example 1-3, 5" value={o.range ?? ""} onChange={(e) => set({ ...o, range: e.target.value })} />
          </div>
        )}
      </fieldset>
    </div>
  );
}
