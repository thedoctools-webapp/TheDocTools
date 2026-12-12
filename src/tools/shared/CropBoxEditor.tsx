import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import type { CropBox } from "./pixelImage";

type Corner = "nw" | "ne" | "sw" | "se";
interface Drag { kind: "move" | Corner; startX: number; startY: number; box: CropBox }

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

/** A box dragged by one corner while the opposite corner stays put; `ratio` (width divided by height) keeps the shape. */
export function resizeFromCorner(box: CropBox, corner: Corner, px: number, py: number, width: number, height: number, ratio: number | null): CropBox {
  const ax = corner === "nw" || corner === "sw" ? box.x + box.width : box.x, ay = corner === "nw" || corner === "ne" ? box.y + box.height : box.y;
  const left = corner === "nw" || corner === "sw", up = corner === "nw" || corner === "ne";
  const roomX = left ? ax : width - ax, roomY = up ? ay : height - ay;
  let w = clamp(Math.round(left ? ax - px : px - ax), 1, roomX), h = clamp(Math.round(up ? ay - py : py - ay), 1, roomY);
  if (ratio) {
    h = Math.round(w / ratio);
    if (h > roomY) { h = roomY; w = Math.round(h * ratio); }
    w = clamp(w, 1, roomX); h = clamp(h, 1, roomY);
  }
  return { x: left ? ax - w : ax, y: up ? ay - h : ay, width: w, height: h };
}

/**
 * The picture with a crop box on top. The box is kept in pixels of the full
 * picture; the screen size only decides how far a drag moves it.
 */
export function CropBoxEditor({ file, box, ratio, onChange, onSize }: { file: File; box: CropBox; ratio: number | null; onChange: (box: CropBox) => void; onSize: (width: number, height: number) => void }) {
  const [url, setUrl] = useState("");
  const [size, setSize] = useState<{ width: number; height: number } | null>(null);
  const [failed, setFailed] = useState(false);
  const frame = useRef<HTMLDivElement>(null);
  const drag = useRef<Drag | null>(null);

  useEffect(() => {
    const next = URL.createObjectURL(file);
    setUrl(next); setSize(null); setFailed(false);
    return () => URL.revokeObjectURL(next);
  }, [file]);

  const toPicture = (event: PointerEvent) => {
    const rect = frame.current!.getBoundingClientRect();
    return { x: ((event.clientX - rect.left) / rect.width) * size!.width, y: ((event.clientY - rect.top) / rect.height) * size!.height };
  };
  const begin = (kind: Drag["kind"]) => (event: PointerEvent<HTMLElement>) => {
    if (!size) return;
    event.preventDefault(); event.stopPropagation();
    event.currentTarget.setPointerCapture(event.pointerId);
    const p = toPicture(event);
    drag.current = { kind, startX: p.x, startY: p.y, box };
  };
  const onMove = (event: PointerEvent<HTMLElement>) => {
    const d = drag.current;
    if (!d || !size) return;
    const p = toPicture(event);
    if (d.kind === "move") onChange({ ...d.box, x: clamp(Math.round(d.box.x + p.x - d.startX), 0, size.width - d.box.width), y: clamp(Math.round(d.box.y + p.y - d.startY), 0, size.height - d.box.height) });
    else onChange(resizeFromCorner(d.box, d.kind, p.x, p.y, size.width, size.height, ratio));
  };
  const end = () => { drag.current = null; };

  const onKey = (event: KeyboardEvent<HTMLDivElement>) => {
    if (!size) return;
    const dx = event.key === "ArrowLeft" ? -1 : event.key === "ArrowRight" ? 1 : 0, dy = event.key === "ArrowUp" ? -1 : event.key === "ArrowDown" ? 1 : 0;
    if (!dx && !dy) return;
    event.preventDefault();
    const step = Math.max(1, Math.round(Math.max(size.width, size.height) / 100));
    if (event.shiftKey) onChange(resizeFromCorner(box, "se", box.x + box.width + dx * step, box.y + box.height + dy * step, size.width, size.height, ratio));
    else onChange({ ...box, x: clamp(box.x + dx * step, 0, size.width - box.width), y: clamp(box.y + dy * step, 0, size.height - box.height) });
  };

  const pct = (v: number, of: number) => `${(v / of) * 100}%`;
  const shown = size && box.width > 0 && box.height > 0 && box.x + box.width <= size.width && box.y + box.height <= size.height;
  // Handles sit inside the corners, so they stay reachable when the box touches the edge, and take at most a third of a side, so a small box can still be moved by its middle.
  const handle = "absolute h-11 w-11 max-h-[34%] max-w-[34%] touch-none after:absolute after:h-4 after:w-4 after:max-h-full after:max-w-full after:border-primary after:bg-background";
  const corners: Record<Corner, string> = {
    nw: "left-0 top-0 cursor-nwse-resize after:left-0 after:top-0 after:border-b-2 after:border-r-2",
    ne: "right-0 top-0 cursor-nesw-resize after:right-0 after:top-0 after:border-b-2 after:border-l-2",
    sw: "bottom-0 left-0 cursor-nesw-resize after:bottom-0 after:left-0 after:border-r-2 after:border-t-2",
    se: "bottom-0 right-0 cursor-nwse-resize after:bottom-0 after:right-0 after:border-l-2 after:border-t-2",
  };

  if (failed) return <p role="status" className="text-sm text-destructive">This picture cannot be shown here. You can still type the box in pixels.</p>;
  return (
    <div className="flex justify-center">
      <div ref={frame} className="relative inline-block select-none overflow-hidden rounded-md border border-border bg-muted">
        {url && <img src={url} alt="The picture to crop" draggable={false} className="block max-h-[60vh] max-w-full" onLoad={(event) => { const { naturalWidth: width, naturalHeight: height } = event.currentTarget; setSize({ width, height }); onSize(width, height); }} onError={() => setFailed(true)} />}
        {shown && (
          <>
            {/* design-token-exception: canvas overlay | the part that will be cut away is dimmed on any theme */}
            <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 bg-black/55" style={{ height: pct(box.y, size.height) }} />
            <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 bg-black/55" style={{ height: pct(size.height - box.y - box.height, size.height) }} />
            <div aria-hidden="true" className="pointer-events-none absolute left-0 bg-black/55" style={{ top: pct(box.y, size.height), height: pct(box.height, size.height), width: pct(box.x, size.width) }} />
            <div aria-hidden="true" className="pointer-events-none absolute right-0 bg-black/55" style={{ top: pct(box.y, size.height), height: pct(box.height, size.height), width: pct(size.width - box.x - box.width, size.width) }} />
            <div
              role="group" tabIndex={0}
              aria-label={`Crop box, ${box.width} by ${box.height} pixels, ${box.x} from the left and ${box.y} from the top. Arrow keys move it, Shift with arrow keys resizes it.`}
              className="absolute cursor-move touch-none border-2 border-primary outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
              style={{ left: pct(box.x, size.width), top: pct(box.y, size.height), width: pct(box.width, size.width), height: pct(box.height, size.height) }}
              onPointerDown={begin("move")} onPointerMove={onMove} onPointerUp={end} onPointerCancel={end} onKeyDown={onKey}
            >
              {/* design-token-exception: canvas overlay | guide lines over a photo */}
              <div aria-hidden="true" className="pointer-events-none absolute inset-y-0 left-1/3 w-px bg-white/50" />
              <div aria-hidden="true" className="pointer-events-none absolute inset-y-0 left-2/3 w-px bg-white/50" />
              <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-1/3 h-px bg-white/50" />
              <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-2/3 h-px bg-white/50" />
              {(["nw", "ne", "sw", "se"] as const).map((corner) => (
                <span
                  key={corner} aria-hidden="true" data-corner={corner}
                  className={`${handle} ${corners[corner]}`}
                  onPointerDown={begin(corner)} onPointerMove={onMove} onPointerUp={end} onPointerCancel={end}
                />
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
