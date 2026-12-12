import { Maximize2 } from "lucide-react";
import ToolShell from "../shell/ToolShell";
import { ChoiceButtons, NumberField } from "../shared/TextOptionControls";
import { DetailPreview, Group, SaveAsChoice, usePictureSize } from "../shared/PixelControls";
import { MAX_PIXELS } from "../shared/pixelImage";
import config from "./tool.config";
import { apply, type Options } from "./engine";

function ResultSize({ files, o }: { files: File[]; o: Options }) {
  const size = usePictureSize(files[0]);
  if (!size) return <p role="status" className="text-sm text-muted-foreground">Reading the picture.</p>;
  const width = size.width * Number(o.factor), height = size.height * Number(o.factor), tooBig = width * height > MAX_PIXELS;
  return (
    <p role="status" className={`text-sm ${tooBig ? "text-destructive" : "text-muted-foreground"}`}>
      {size.width} x {size.height} pixels becomes {width} x {height} pixels.
      {tooBig ? ` That is over the limit of ${MAX_PIXELS / 1_000_000} million pixels; choose a smaller factor.` : ""}
      {files.length > 1 ? ` Shown for the first of ${files.length} pictures.` : ""}
    </p>
  );
}

const ImageUpscalerTool = () => (
  <ToolShell<Options>
    config={config}
    icon={Maximize2}
    colorClass="bg-role-image"
    loadEngine={() => import("./engine")}
    defaultOptions={{ factor: "2", look: "smooth", sharpen: 50, saveAs: "auto" }}
    reorderable={false}
    actionLabel={(n) => (n > 1 ? `Enlarge ${n} pictures` : "Enlarge")}
    renderOptions={(o, set, files) => (
      <div className="space-y-4">
        <DetailPreview files={files} options={o} apply={apply} />
        <ResultSize files={files} o={o} />
        <Group label="How much larger"><ChoiceButtons label="How much larger" value={o.factor} choices={[["2", "2 times"], ["3", "3 times"], ["4", "4 times"]]} onChange={(factor) => set({ ...o, factor })} /></Group>
        <Group label="Look">
          <ChoiceButtons label="Look" value={o.look} choices={[["smooth", "Smooth (photos)"], ["blocks", "Blocks (pixel art)"]]} onChange={(look) => set({ ...o, look })} />
          <p className="text-xs text-muted-foreground">Enlarging adds no detail. Smooth blends neighbouring pixels; Blocks repeats each pixel as a square.</p>
        </Group>
        {o.look === "smooth" && <NumberField id="up-sharpen" label="Sharpen (0 to 200 percent)" value={o.sharpen} min={0} max={200} onChange={(sharpen) => set({ ...o, sharpen })} />}
        <SaveAsChoice value={o.saveAs} onChange={(saveAs) => set({ ...o, saveAs })} />
      </div>
    )}
  />
);

export default ImageUpscalerTool;
