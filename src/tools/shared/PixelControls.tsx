import { useEffect, useRef, useState, type ReactNode } from "react";
import { ChoiceButtons } from "./TextOptionControls";
import { InvalidImageInput, type Raster, type SaveAs } from "./pixelImage";
import { decodePreview } from "./pixelImageBrowser";

/** A visible label above a group of pick-one buttons. */
export function Group({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="space-y-2">
      <p className="text-sm font-medium text-foreground">{label}</p>
      {children}
    </div>
  );
}

/** File type choice for tools whose result is a changed copy of a photo. */
export function SaveAsChoice({ value, onChange }: { value: SaveAs; onChange: (value: SaveAs) => void }) {
  return (
    <Group label="Save as">
      <ChoiceButtons label="Save as" value={value} choices={[["auto", "Like the original"], ["png", "PNG (exact)"], ["jpg", "JPG (smaller)"]]} onChange={onChange} />
      <p className="text-xs text-muted-foreground">Like the original keeps a JPG as JPG and saves other types as PNG. JPG has no see-through areas; they become white.</p>
    </Group>
  );
}

/**
 * Live preview beside the settings: the tool's own pixel function runs on a
 * small copy of the first picture, so what is shown is what the full run does.
 * `scale` lets size-based settings (blur, block size) shrink with the copy.
 */
export function PixelPreview<O>({ files, options, apply }: { files: File[]; options: O; apply: (raster: Raster, options: O, scale: number) => Raster }) {
  const file = files[0];
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [small, setSmall] = useState<{ raster: Raster; scale: number } | null>(null);
  const [note, setNote] = useState("");
  const key = JSON.stringify(options);

  useEffect(() => {
    let live = true;
    setSmall(null); setNote("");
    if (!file) return;
    decodePreview(file).then((s) => { if (live) setSmall(s); }).catch(() => { if (live) setNote("This picture cannot be previewed."); });
    return () => { live = false; };
  }, [file]);

  useEffect(() => {
    if (!small) return;
    const timer = window.setTimeout(() => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      try {
        const out = apply(small.raster, options, small.scale);
        canvas.width = out.width; canvas.height = out.height;
        canvas.getContext("2d")?.putImageData(new ImageData(new Uint8ClampedArray(out.data), out.width, out.height), 0, 0);
        setNote("");
      } catch (e) {
        setNote(e instanceof InvalidImageInput ? e.message : "The preview could not be drawn.");
      }
    }, 80);
    return () => window.clearTimeout(timer);
    // `key` stands for the options object, which is new on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [small, key, apply]);

  if (!file) return null;
  return (
    <figure className="space-y-2">
      <canvas ref={canvasRef} role="img" aria-label="Preview of the result" className={`mx-auto max-h-72 max-w-full rounded-md border border-border bg-muted ${small && !note ? "" : "hidden"}`} />
      {note && <p role="status" className="text-sm text-destructive">{note}</p>}
      <figcaption className="text-center text-xs text-muted-foreground">
        {small && small.scale < 1 ? "Preview at reduced size." : "Preview."}{files.length > 1 ? ` First of ${files.length} pictures; the same settings apply to all.` : ""}
      </figcaption>
    </figure>
  );
}
