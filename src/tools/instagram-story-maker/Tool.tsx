import { Instagram, Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import ToolShell from "../shell/ToolShell";
import { ChoiceButtons, NumberField, SelectField, TextField } from "../shared/TextOptionControls";
import { ColorField } from "../shared/ColorControls";
import { Group, PixelPreview } from "../shared/PixelControls";
import type { Raster } from "../shared/pixelImage";
import { browserText } from "../shared/textLayerBrowser";
import config from "./tool.config";
import { DEFAULT_OPTIONS, MAX_TEXTS, OVERLAYS, TEXT_KINDS, story, type Options, type Overlay, type StoryText, type TextKind } from "./engine";

const PREVIEW_WIDTH = 270;
const preview = (raster: Raster, options: Options) => story(raster, options, browserText, PREVIEW_WIDTH).raster;
const OVERLAY_CHOICES: ReadonlyArray<readonly [Overlay, string]> = [["none", "None"], ...(Object.keys(OVERLAYS) as Exclude<Overlay, "none">[]).map((key) => [key, OVERLAYS[key].label] as const)];
const KIND_CHOICES = (Object.keys(TEXT_KINDS) as TextKind[]).map((key) => [key, TEXT_KINDS[key].label] as const);
const NEW_TEXTS: StoryText[] = [{ text: "Your headline", kind: "headline", y: 75 }, { text: "A second line", kind: "subtitle", y: 82 }, { text: "#hashtag", kind: "hashtag", y: 88 }, { text: "More text", kind: "subtitle", y: 20 }];

const InstagramStoryMakerTool = () => (
  <ToolShell<Options>
    config={config}
    icon={Instagram}
    colorClass="bg-role-image"
    loadEngine={() => import("./engine")}
    defaultOptions={DEFAULT_OPTIONS}
    reorderable={false}
    actionLabel={() => "Make story"}
    renderOptions={(o, set, files) => {
      const setText = (index: number, change: Partial<StoryText>) => set({ ...o, texts: o.texts.map((t, i) => (i === index ? { ...t, ...change } : t)) });
      return (
        <div className="space-y-4">
          <PixelPreview files={files} options={o} apply={preview} />
          <Group label="Picture">
            <ChoiceButtons label="Picture" value={o.fit} choices={[["fill", "Fill the story (edges trimmed)"], ["inside", "Show whole picture"]]} onChange={(fit) => set({ ...o, fit })} />
          </Group>
          {o.fit === "fill"
            ? <NumberField id="story-keep" label="Part to keep: 0 is the left or top, 100 the right or bottom" value={o.keep} min={0} max={100} onChange={(keep) => set({ ...o, keep })} />
            : <ColorField id="story-color" label="Colour around the picture" value={o.color} onChange={(color) => set({ ...o, color })} />}
          <Group label="Colour overlay">
            <ChoiceButtons label="Colour overlay" value={o.overlay} choices={OVERLAY_CHOICES} onChange={(overlay) => set({ ...o, overlay })} />
          </Group>
          <div className="space-y-3">
            <p className="text-sm font-medium text-foreground">Texts</p>
            {o.texts.length === 0 && <p className="text-sm text-muted-foreground">No text. The story will show the picture only.</p>}
            {o.texts.map((t, i) => (
              <div key={i} role="group" aria-label={`Text ${i + 1}`} className="flex flex-wrap items-end gap-3 rounded-md border border-border p-3">
                <TextField id={`story-text-${i}`} label={`Text ${i + 1}`} className="w-full font-sans sm:w-72" value={t.text} onChange={(text) => setText(i, { text })} />
                <SelectField id={`story-kind-${i}`} label="Size" value={t.kind} choices={KIND_CHOICES} onChange={(kind) => setText(i, { kind })} />
                <NumberField id={`story-y-${i}`} label="Down in % (0 to 100)" value={t.y} min={0} max={100} onChange={(y) => setText(i, { y })} />
                <Button type="button" variant="outline" size="icon" className="h-11 w-11" aria-label={`Remove text ${i + 1}`} onClick={() => set({ ...o, texts: o.texts.filter((_, k) => k !== i) })}><X className="h-4 w-4" /></Button>
              </div>
            ))}
            <Button type="button" variant="outline" className="min-h-11" disabled={o.texts.length >= MAX_TEXTS} onClick={() => set({ ...o, texts: [...o.texts, NEW_TEXTS[Math.min(o.texts.length, NEW_TEXTS.length - 1)]] })}>
              <Plus className="h-4 w-4" aria-hidden="true" /> Add text
            </Button>
            <p className="text-xs text-muted-foreground">Texts are white, centred and wrapped to fit the width. Instagram places its own buttons over the top and bottom of a story, so keep text away from those edges.</p>
          </div>
          <Group label="Save as">
            <ChoiceButtons label="Save as" value={o.saveAs} choices={[["png", "PNG (exact)"], ["jpg", "JPG (smaller)"]]} onChange={(saveAs) => set({ ...o, saveAs })} />
          </Group>
        </div>
      );
    }}
  />
);

export default InstagramStoryMakerTool;
