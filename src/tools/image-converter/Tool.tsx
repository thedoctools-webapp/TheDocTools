import { Repeat } from "lucide-react";
import ToolShell from "../shell/ToolShell";
import { ChoiceButtons, NumberField } from "../shared/TextOptionControls";
import { ColorField } from "../shared/ColorControls";
import { Group } from "../shared/PixelControls";
import config from "./tool.config";
import { TARGETS, hasQuality, needsBackground, type Options, type Target } from "./engine";

const ABOUT: Record<Target, string> = {
  jpg: "Small files for photos. Loses some detail and has no see-through areas.",
  png: "Every pixel stored exactly, see-through areas kept. Photos become large files.",
  webp: "Small files with see-through areas kept. Loses some detail at the quality you set.",
  gif: "At most 256 colours, so photos lose colour. One frame; pixels are fully see-through or fully solid.",
  bmp: "Stored without compression, so files are large. No see-through areas.",
  ico: "An icon for websites and Windows, at most 256 pixels wide and high. Larger pictures are made smaller to fit.",
};
const ImageConverterTool = () => (
  <ToolShell<Options>
    config={config}
    icon={Repeat}
    colorClass="bg-role-image"
    loadEngine={() => import("./engine")}
    defaultOptions={{ to: "jpg", quality: 90, background: "#ffffff" }}
    reorderable={false}
    actionLabel={(n, o) => (n > 1 ? `Convert ${n} pictures` : `Convert to ${TARGETS.find(([key]) => key === o.to)?.[1] ?? "JPG"}`)}
    renderOptions={(o, set) => {
      return (
        <div className="space-y-4">
          <Group label="Convert to">
            <ChoiceButtons label="Convert to" value={o.to} choices={TARGETS} onChange={(to) => set({ ...o, to })} />
            <p className="text-xs text-muted-foreground">{ABOUT[o.to]}</p>
          </Group>
          {hasQuality(o.to) && <NumberField id="ic-quality" label="Quality (1 to 100)" value={o.quality} min={1} max={100} onChange={(quality) => set({ ...o, quality })} />}
          {needsBackground(o.to) && <ColorField id="ic-background" label="Colour behind see-through areas" value={o.background} onChange={(background) => set({ ...o, background })} />}
        </div>
      );
    }}
  />
);

export default ImageConverterTool;
