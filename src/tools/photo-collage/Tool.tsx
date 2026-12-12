import { useEffect, useRef, useState } from "react";
import { Grid3X3 } from "lucide-react";
import ToolShell from "../shell/ToolShell";
import { ChoiceButtons, NumberField } from "../shared/TextOptionControls";
import { ColorField } from "../shared/ColorControls";
import { Group } from "../shared/PixelControls";
import { InvalidImageInput, type Raster } from "../shared/pixelImage";
import { decodePreview } from "../shared/pixelImageBrowser";
import config from "./tool.config";
import { DEFAULT_OPTIONS, MIN_PICTURES, collageGrid, compose, type Options } from "./engine";

const PREVIEW_WIDTH = 320;

/** The engine's own layout run on small copies of the pictures. */
function CollagePreview({ files, options }: { files: File[]; options: Options }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [small, setSmall] = useState<Raster[] | null>(null);
  const [note, setNote] = useState("");
  const key = JSON.stringify(options);

  useEffect(() => {
    let live = true;
    setSmall(null); setNote("");
    Promise.all(files.map((file) => decodePreview(file, 240).then((s) => s.raster)))
      .then((rasters) => { if (live) setSmall(rasters); })
      .catch(() => { if (live) setNote("One of the pictures cannot be previewed."); });
    return () => { live = false; };
  }, [files]);

  useEffect(() => {
    if (!small) return;
    const timer = window.setTimeout(() => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      try {
        const full = collageGrid(small.length, options);
        const out = compose(small, options, Math.min(1, PREVIEW_WIDTH / full.width));
        canvas.width = out.width; canvas.height = out.height;
        canvas.getContext("2d")?.putImageData(new ImageData(new Uint8ClampedArray(out.data), out.width, out.height), 0, 0);
        setNote(`Result: ${full.width} x ${full.height} pixels, ${full.columns} across and ${full.rows} down.`);
      } catch (e) {
        setNote(e instanceof InvalidImageInput ? e.message : "The preview could not be drawn.");
      }
    }, 80);
    return () => window.clearTimeout(timer);
    // `key` stands for the options object, which is new on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [small, key]);

  if (files.length < MIN_PICTURES) return <p role="status" className="text-sm text-muted-foreground">Add at least {MIN_PICTURES} pictures to see the collage.</p>;
  const failed = note !== "" && !note.startsWith("Result:");
  return (
    <figure className="space-y-2">
      <canvas ref={canvasRef} role="img" aria-label="Preview of the collage" className={`mx-auto max-h-80 max-w-full rounded-md border border-border bg-muted ${small && !failed ? "" : "hidden"}`} />
      <p role="status" className={`text-center text-sm ${failed ? "text-destructive" : "text-muted-foreground"}`}>{note || "Reading the pictures."}</p>
      <figcaption className="text-center text-xs text-muted-foreground">Preview at reduced size. Pictures fill the cells in the order of the list above; use the arrows there to reorder them.</figcaption>
    </figure>
  );
}

const PhotoCollageTool = () => (
  <ToolShell<Options>
    config={config}
    icon={Grid3X3}
    colorClass="bg-role-image"
    loadEngine={() => import("./engine")}
    defaultOptions={DEFAULT_OPTIONS}
    actionLabel={(n) => `Make collage of ${n} pictures`}
    renderOptions={(o, set, files) => (
      <div className="space-y-4">
        <CollagePreview files={files} options={o} />
        <Group label="Columns">
          <ChoiceButtons label="Columns" value={o.columns} choices={[["auto", "Auto"], ["1", "1"], ["2", "2"], ["3", "3"], ["4", "4"], ["5", "5"]]} onChange={(columns) => set({ ...o, columns })} />
          <p className="text-xs text-muted-foreground">Auto makes the grid as close to square as the number of pictures allows. Every picture is used; a short last row is centred.</p>
        </Group>
        <Group label="Cell shape">
          <ChoiceButtons label="Cell shape" value={o.shape} choices={[["square", "Square"], ["wide", "Wide 4:3"], ["tall", "Tall 3:4"]]} onChange={(shape) => set({ ...o, shape })} />
        </Group>
        <Group label="Pictures">
          <ChoiceButtons label="Pictures" value={o.fit} choices={[["fill", "Fill the cell (edges trimmed)"], ["inside", "Show whole picture"]]} onChange={(fit) => set({ ...o, fit })} />
        </Group>
        <div className="grid max-w-2xl grid-cols-1 gap-3 sm:grid-cols-2">
          <NumberField id="collage-cell" label="Cell width in pixels (100 to 2000)" value={o.cell} min={100} max={2000} onChange={(cell) => set({ ...o, cell })} />
          <NumberField id="collage-gap" label="Gap in pixels (0 to 200)" value={o.gap} min={0} max={200} onChange={(gap) => set({ ...o, gap })} />
          <NumberField id="collage-corner" label="Rounded corners in pixels" value={o.corner} min={0} max={1000} onChange={(corner) => set({ ...o, corner })} />
          <ColorField id="collage-color" label="Background colour" value={o.color} onChange={(color) => set({ ...o, color })} />
        </div>
        <Group label="Save as">
          <ChoiceButtons label="Save as" value={o.saveAs} choices={[["png", "PNG (exact)"], ["jpg", "JPG (smaller)"]]} onChange={(saveAs) => set({ ...o, saveAs })} />
        </Group>
      </div>
    )}
  />
);

export default PhotoCollageTool;
