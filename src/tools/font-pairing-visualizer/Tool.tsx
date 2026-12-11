import { useEffect } from "react";
import { Type } from "lucide-react";
import { Button } from "@/components/ui/button";
import TextToolShell from "../text/TextToolShell";
import { NumberField, SelectField } from "../shared/TextOptionControls";
import config from "./tool.config";
import { DEFAULT_FONT_PAIR_OPTIONS, FONTS, FONT_NAMES, PAIRS, nearestWeight, previewUrl, type FontPairOptions } from "./engine";

const has = (object: object, key: string) => Object.prototype.hasOwnProperty.call(object, key);

const FONT_CHOICES = FONT_NAMES.map((name) => [name, name] as const);
const known = (name: string) => has(FONTS, name);

/** Loads a listed font from Google Fonts for the sample. The address is built from the font table, never from typed text. */
function useGoogleFont(name: string) {
  useEffect(() => {
    if (!known(name)) return;
    const id = `font-pair-${name.replace(/ /g, "-")}`;
    if (document.getElementById(id)) return;
    const link = document.createElement("link");
    link.id = id; link.rel = "stylesheet"; link.href = previewUrl(name);
    document.head.appendChild(link);
  }, [name]);
}

function Sample({ options }: { options: FontPairOptions }) {
  useGoogleFont(options.heading);
  useGoogleFont(options.body);
  const size = (value: number, min: number, max: number) => (Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : min);
  const heading = { fontFamily: `'${options.heading}', ${FONTS[options.heading].kind}`, fontWeight: options.headingWeight };
  const body = { fontFamily: `'${options.body}', ${FONTS[options.body].kind}`, fontWeight: options.bodyWeight, fontSize: size(options.bodySize, 12, 24) };
  return (
    <div className="overflow-hidden rounded-md border border-border bg-card p-6" role="group" aria-label="Sample in the chosen fonts">
      <p data-testid="font-sample-heading" className="break-words text-foreground" style={{ ...heading, fontSize: size(options.headingSize, 16, 120), lineHeight: 1.1 }}>The quick brown fox</p>
      <p data-testid="font-sample-body" className="mt-4 text-foreground" style={{ ...body, lineHeight: 1.6 }}>Good type pairs a heading font with character and a body font that is easy to read at length. Look at how the two sit together here: letter shapes, spacing, and the numbers 0123456789.</p>
      <p className="mt-4 text-foreground" style={{ ...heading, fontSize: size(options.bodySize, 12, 24) * 1.4 }}>A smaller heading in the same font</p>
    </div>
  );
}

export default function FontPairingVisualizerTool() {
  return (
    <TextToolShell<FontPairOptions>
      config={config}
      icon={Type}
      colorClass="bg-role-dev"
      loadEngine={() => import("./engine")}
      defaultOptions={DEFAULT_FONT_PAIR_OPTIONS}
      actionLabel="Generate CSS"
      safetyNotice="This tool loads the fonts you pick from Google Fonts, so your browser contacts Google while you use it."
      safetyNoticeTone="info"
      renderCustomInput={(options, setOptions) => {
        const o = known(options.heading) && known(options.body) ? options : DEFAULT_FONT_PAIR_OPTIONS;
        const pick = (heading: string, body: string) => setOptions({ ...o, heading, body, headingWeight: nearestWeight(heading, o.headingWeight), bodyWeight: nearestWeight(body, o.bodyWeight) });
        const weights = (name: string) => FONTS[name].weights.map((w) => [String(w), String(w)] as const);
        return (
          <div className="space-y-4">
            <div className="flex flex-wrap gap-2" role="group" aria-label="Suggested pairs">
              {PAIRS.map(([heading, body]) => <Button key={heading} type="button" size="sm" variant={o.heading === heading && o.body === body ? "default" : "outline"} aria-pressed={o.heading === heading && o.body === body} className="min-h-11" onClick={() => pick(heading, body)}>{heading} + {body}</Button>)}
            </div>
            <div className="grid max-w-2xl grid-cols-1 gap-3 sm:grid-cols-2">
              <SelectField id="font-heading" label="Heading font" value={o.heading} choices={FONT_CHOICES} onChange={(heading) => pick(heading, o.body)} />
              <SelectField id="font-body" label="Body font" value={o.body} choices={FONT_CHOICES} onChange={(body) => pick(o.heading, body)} />
              <SelectField id="font-heading-weight" label="Heading weight" value={String(o.headingWeight)} choices={weights(o.heading)} onChange={(w) => setOptions({ ...o, headingWeight: Number(w) })} />
              <SelectField id="font-body-weight" label="Body weight" value={String(o.bodyWeight)} choices={weights(o.body)} onChange={(w) => setOptions({ ...o, bodyWeight: Number(w) })} />
              <NumberField id="font-heading-size" label="Heading size in px (16 to 120)" value={o.headingSize} min={16} max={120} onChange={(headingSize) => setOptions({ ...o, headingSize })} />
              <NumberField id="font-body-size" label="Body size in px (12 to 24)" value={o.bodySize} min={12} max={24} onChange={(bodySize) => setOptions({ ...o, bodySize })} />
            </div>
            <Sample options={o} />
          </div>
        );
      }}
      specs={{ input: "Settings", output: "CSS code" }}
    />
  );
}
