import { QrCode } from "lucide-react";
import TextToolShell from "../text/TextToolShell";
import { ChoiceRow, NumberField } from "../shared/TextOptionControls";
import { ColorField } from "../shared/ColorControls";
import { CodePictureResult } from "../shared/CodePictureResult";
import { contrastRatio, parseColor, relativeLuminance } from "../shared/colorMath";
import config from "./tool.config";
import { DEFAULT_QR_OPTIONS, MAX_QR_MARGIN, MAX_QR_PIXELS, MIN_QR_PIXELS, QR_LEVELS, type QrOptions } from "./engine";

/** Things that make a code hard to scan; an unreadable colour is left for the engine to explain. */
function cautions(options: QrOptions): string[] {
  const notes: string[] = [];
  if (Number.isFinite(options.margin) && options.margin < 4) notes.push("Scanners expect a clear border of at least 4 squares around the code.");
  try {
    const dark = parseColor(options.dark), light = parseColor(options.light);
    if (light.a < 1 || dark.a < 1) notes.push("A see-through colour only scans when the code sits on a surface that keeps the squares darker than their background.");
    else if (relativeLuminance(dark) > relativeLuminance(light)) notes.push("Light squares on a darker background: many scanner apps cannot read this.");
    else if (contrastRatio(dark, light) < 3) notes.push("These two colours are close in brightness, so scanners may not tell the squares from the background.");
  } catch { /* the engine explains the colour */ }
  return notes;
}

function inputNote(input: string): string | null {
  if (!input) return null;
  const bytes = new TextEncoder().encode(input).length;
  const edge = /^\s|\s$/.test(input) ? " It starts or ends with a space or line break, which will be part of the code." : "";
  return `${bytes.toLocaleString("en-US")} ${bytes === 1 ? "byte" : "bytes"}, stored exactly as typed.${edge}`;
}

function sizeNote(svg: string): string {
  const size = /^<svg [^>]*width="(\d+)"[^>]*viewBox="0 0 (\d+) /.exec(svg);
  return size ? `PNG size: ${size[1]} x ${size[1]} pixels (${size[2]} squares across including the border, each a whole number of pixels). Test the code with your phone before printing.` : "";
}

export default function QrCodeGeneratorTool() {
  return (
    <TextToolShell<QrOptions>
      config={config}
      icon={QrCode}
      colorClass="bg-role-dev"
      loadEngine={() => import("./engine")}
      defaultOptions={DEFAULT_QR_OPTIONS}
      actionLabel="Create QR code"
      renderOptions={(options, setOptions) => (
        <div className="space-y-4">
          <ChoiceRow label="Error correction (damage the code can survive)" value={options.level} choices={QR_LEVELS} onChange={(level) => setOptions({ ...options, level })} />
          <div className="flex flex-wrap items-end gap-3">
            <NumberField id="qr-size" label={`Size in pixels (${MIN_QR_PIXELS} to ${MAX_QR_PIXELS})`} value={options.pixels} min={MIN_QR_PIXELS} max={MAX_QR_PIXELS} onChange={(pixels) => setOptions({ ...options, pixels })} />
            <NumberField id="qr-border" label={`Border in squares (0 to ${MAX_QR_MARGIN})`} value={options.margin} min={0} max={MAX_QR_MARGIN} onChange={(margin) => setOptions({ ...options, margin })} />
          </div>
          <div className="flex flex-wrap items-end gap-3">
            <ColorField id="qr-dark" label="Squares colour" value={options.dark} onChange={(dark) => setOptions({ ...options, dark })} />
            <ColorField id="qr-light" label="Background colour" value={options.light} onChange={(light) => setOptions({ ...options, light })} />
          </div>
          {cautions(options).map((note) => <p key={note} role="note" className="rounded-md border border-border bg-muted p-3 text-sm text-foreground">{note}</p>)}
        </div>
      )}
      renderInputFeedback={(input) => { const note = inputNote(input); return note ? <p className="text-xs text-muted-foreground" aria-live="polite">{note}</p> : null; }}
      renderResult={(output) => <CodePictureResult svg={output} alt="The generated QR code" pngName="qr-code.png" note={sizeNote(output)} />}
      copyLabel={() => "Copy SVG code"}
      downloadLabel="Download SVG"
      specs={{ input: "Text or web address", output: "SVG or PNG picture" }}
    />
  );
}
