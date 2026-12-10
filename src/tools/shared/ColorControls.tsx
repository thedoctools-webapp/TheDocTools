import CodeEditor from "@/components/CodeEditor";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { parseColor, toHex, toRgbText } from "./colorMath";

/** The colour as CSS the browser can paint, or undefined when the text is not a colour yet. */
export function paintable(text: string): string | undefined {
  try { return toRgbText(parseColor(text)); } catch { return undefined; }
}

function pickerValue(text: string): string {
  try { return toHex({ ...parseColor(text), a: 1 }); } catch { return "#000000"; }
}

/** A colour typed as text with the browser's colour picker beside it. */
export function ColorField({ id, label, value, onChange }: { id: string; label: string; value: string; onChange: (value: string) => void }) {
  return (
    <div className="space-y-1">
      <Label htmlFor={id}>{label}</Label>
      <div className="flex gap-2">
        <Input id={id} className="h-11 w-44 font-mono" autoComplete="off" autoCapitalize="none" spellCheck={false} value={value} onChange={(event) => onChange(event.target.value)} />
        <input type="color" aria-label={`${label} picker`} className="h-11 w-11 shrink-0 cursor-pointer rounded-md border border-border bg-card p-1" value={pickerValue(value)} onChange={(event) => onChange(event.target.value)} />
      </div>
    </div>
  );
}

const COLOR_IN_TEXT = /#[0-9a-f]{8}\b|#[0-9a-f]{6}\b|rgba?\([^)\n]*\)|hsla?\([^)\n]*\)/gi;

/** The different colours named in a result, in order, as CSS the browser can paint. */
export function colorsInText(text: string, limit = 60): string[] {
  const seen = new Set<string>();
  for (const match of text.match(COLOR_IN_TEXT) ?? []) {
    const css = paintable(match);
    if (css) seen.add(css);
    if (seen.size >= limit) break;
  }
  return [...seen];
}

/** A text result with a row of swatches for the colours it names. */
export function ColorResult({ output }: { output: string }) {
  const colors = colorsInText(output);
  return (
    <div className="space-y-3">
      {colors.length > 0 && (
        <ul className="flex flex-wrap gap-2" aria-label="Colour swatches">
          {colors.map((css) => (
            <li key={css} className="h-11 w-11 rounded-md border border-border" style={{ backgroundColor: css }} title={css}><span className="sr-only">{css}</span></li>
          ))}
        </ul>
      )}
      <CodeEditor value={output} readOnly label="Result" language="text" minHeight={100} maxHeight={320} showCopyButton={false} />
    </div>
  );
}

/** Shows generated SVG as a picture (an image never runs scripts) above its code. */
export function SvgResult({ output }: { output: string }) {
  return (
    <div className="space-y-3">
      <img alt="Preview of the generated SVG" className="h-48 w-full rounded-md border border-border bg-card object-contain" src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(output)}`} />
      <CodeEditor value={output} readOnly label="Result" language="text" minHeight={100} maxHeight={320} showCopyButton={false} />
    </div>
  );
}
