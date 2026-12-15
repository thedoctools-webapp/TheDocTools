import { useEffect, useId, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Hand, Pencil, Trash2, Undo2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import ToolShell from "../shell/ToolShell";
import { ColorField, paintable } from "../shared/ColorControls";
import { loadPdfJs } from "../shared/pdfText";
import config from "./tool.config";
import { MAX_STROKES, MAX_WIDTH, MIN_WIDTH, type DrawOnPdfOptions, type Stroke } from "./engine";

type Pdf = Awaited<ReturnType<Awaited<ReturnType<typeof loadPdfJs>>["getDocument"]>["promise"]>;
interface Shown { url: string; width: number; height: number }

const PENS = [{ v: 1, label: "Fine" }, { v: 2.5, label: "Medium" }, { v: 5, label: "Thick" }, { v: 12, label: "Marker" }];
const share = (v: number) => Math.round(Math.min(1, Math.max(0, v)) * 10000) / 10000;
const fileKeyOf = (f: File) => `${f.name}|${f.size}|${f.lastModified}`;

/** Opens the PDF once per file and draws the chosen page as a picture. `pages` is null while reading and 0 when the file cannot be read. */
function usePagePicture(file: File, pageNumber: number) {
  const [pdf, setPdf] = useState<Pdf | null>(null);
  const [pages, setPages] = useState<number | null>(null);
  const [shown, setShown] = useState<Shown | null>(null);

  useEffect(() => {
    let alive = true;
    let opened: Pdf | undefined;
    setPdf(null); setPages(null);
    (async () => {
      try {
        const lib = await loadPdfJs();
        opened = await lib.getDocument({ data: new Uint8Array(await file.arrayBuffer()), isEvalSupported: false, verbosity: 0 } as Parameters<typeof lib.getDocument>[0]).promise;
        if (!alive) { void opened.destroy(); return; }
        setPdf(opened); setPages(opened.numPages);
      } catch {
        if (alive) setPages(0);
      }
    })();
    return () => { alive = false; void opened?.destroy(); };
  }, [file]);

  useEffect(() => {
    if (!pdf || pageNumber < 1 || pageNumber > pdf.numPages) return;
    let alive = true;
    let url = "";
    let task: { cancel: () => void; promise: Promise<void> } | undefined;
    setShown(null);
    (async () => {
      try {
        const lib = await loadPdfJs();
        const page = await pdf.getPage(pageNumber);
        const base = page.getViewport({ scale: 1 }); // the page as shown: turn and trim included
        const viewport = page.getViewport({ scale: Math.min(2, 1100 / base.width) });
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.floor(viewport.width));
        canvas.height = Math.max(1, Math.floor(viewport.height));
        const context = canvas.getContext("2d");
        if (!context || !alive) return;
        context.fillStyle = "#ffffff";
        context.fillRect(0, 0, canvas.width, canvas.height);
        task = page.render({ canvasContext: context, viewport, annotationMode: lib.AnnotationMode.ENABLE_STORAGE });
        await task.promise;
        const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
        canvas.width = 0; canvas.height = 0;
        page.cleanup();
        if (!alive || !blob) return;
        url = URL.createObjectURL(blob);
        setShown({ url, width: base.width, height: base.height });
      } catch { /* a cancelled drawing: the next page takes over */ }
    })();
    return () => { alive = false; task?.cancel(); if (url) URL.revokeObjectURL(url); };
  }, [pdf, pageNumber]);

  return { pages, shown };
}

const toPath = (points: number[], w: number, h: number) => {
  let d = "";
  for (let i = 0; i + 1 < points.length; i += 2) d += `${i === 0 ? "M" : "L"}${(points[i] * w).toFixed(2)} ${(points[i + 1] * h).toFixed(2)}`;
  // A single tap: a line of no length, drawn as a dot by the round pen end.
  return points.length === 2 ? `${d}L${(points[0] * w).toFixed(2)} ${(points[1] * h).toFixed(2)}` : d;
};

function DrawPanel({ file, o, set }: { file: File; o: DrawOnPdfOptions; set: (o: DrawOnPdfOptions) => void }) {
  const ids = useId();
  const [pageNumber, setPageNumber] = useState(1);
  const [color, setColor] = useState("#d21f3c");
  const [width, setWidth] = useState(2.5);
  const [penOn, setPenOn] = useState(true);
  const [live, setLive] = useState<number[] | null>(null);
  const [keyPen, setKeyPen] = useState<{ x: number; y: number; down: boolean } | null>(null);
  const liveRef = useRef<number[] | null>(null);
  const bounds = useRef<DOMRect | null>(null);
  const { pages, shown } = usePagePicture(file, pageNumber);

  // Lines belong to the file they were drawn on: a different file starts clean, the same file keeps them after a refused run.
  const key = fileKeyOf(file);
  useEffect(() => {
    if (o.fileKey !== key) { set({ strokes: [], fileKey: key }); setPageNumber(1); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  const colorOk = paintable(color) !== undefined;
  const widthOk = Number.isFinite(width) && width >= MIN_WIDTH && width <= MAX_WIDTH;
  const full = o.strokes.length >= MAX_STROKES;
  const canDraw = colorOk && widthOk && !full && !!shown;
  const here = o.strokes.filter((s) => s.page === pageNumber);
  const add = (points: number[]) => set({ ...o, fileKey: key, strokes: [...o.strokes, { page: pageNumber, color, width, points } satisfies Stroke] });

  const at = (e: React.PointerEvent) => {
    const b = bounds.current!;
    return [share((e.clientX - b.left) / b.width), share((e.clientY - b.top) / b.height)];
  };
  const down = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!penOn || !canDraw || (e.pointerType === "mouse" && e.button !== 0)) return;
    bounds.current = e.currentTarget.getBoundingClientRect();
    if (bounds.current.width <= 0 || bounds.current.height <= 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    liveRef.current = at(e);
    setLive(liveRef.current);
  };
  const move = (e: React.PointerEvent<HTMLDivElement>) => {
    const line = liveRef.current;
    if (!line) return;
    const [x, y] = at(e);
    if (x === line[line.length - 2] && y === line[line.length - 1]) return;
    liveRef.current = [...line, x, y];
    setLive(liveRef.current);
  };
  const up = () => {
    const line = liveRef.current;
    liveRef.current = null; setLive(null);
    if (line) add(line);
  };
  const cancel = () => { liveRef.current = null; setLive(null); };

  // Keyboard pen: arrows steer, Space or Enter puts the pen down or lifts it.
  const onKey = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (!canDraw) return;
    const step = e.shiftKey ? 0.05 : 0.01;
    const dir: Record<string, [number, number]> = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
    const pen = keyPen ?? { x: 0.5, y: 0.5, down: false };
    if (e.key === " " || e.key === "Enter") {
      e.preventDefault();
      if (pen.down) { if (liveRef.current) add(liveRef.current); liveRef.current = null; setLive(null); }
      else { liveRef.current = [share(pen.x), share(pen.y)]; setLive(liveRef.current); }
      setKeyPen({ ...pen, down: !pen.down });
    } else if (dir[e.key]) {
      e.preventDefault();
      const next = { ...pen, x: share(pen.x + dir[e.key][0]), y: share(pen.y + dir[e.key][1]) };
      if (pen.down && liveRef.current) { liveRef.current = [...liveRef.current, next.x, next.y]; setLive(liveRef.current); }
      setKeyPen(next);
    } else if (e.key === "Escape" && pen.down) {
      cancel(); setKeyPen({ ...pen, down: false });
    }
  };
  const leaveKeys = () => { if (keyPen?.down && liveRef.current) add(liveRef.current); liveRef.current = null; setLive(null); setKeyPen(null); };

  const goTo = (n: number) => { if (!pages) return; cancel(); setKeyPen(null); setPageNumber(Math.min(pages, Math.max(1, Math.round(n) || 1))); };
  const drawnPages = [...new Set(o.strokes.map((s) => s.page))].sort((a, b) => a - b);

  if (pages === null) return <p className="text-sm text-muted-foreground" role="status">Reading PDF pages...</p>;
  if (pages === 0) return <p className="text-sm text-destructive" role="alert">The pages could not be shown. The file may be damaged or locked. Unlock it first with Unlock PDF.</p>;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-4">
        <ColorField id={`${ids}-color`} label="Pen colour" value={color} onChange={setColor} />
        <div className="space-y-1">
          <Label htmlFor={`${ids}-width`}>Thickness (points)</Label>
          <Input id={`${ids}-width`} type="number" inputMode="decimal" min={MIN_WIDTH} max={MAX_WIDTH} step={0.5} className="h-11 w-28" value={Number.isFinite(width) ? width : ""} onChange={(e) => setWidth(e.target.value === "" ? NaN : Number(e.target.value))} />
        </div>
        <fieldset>
          <legend className="sr-only">Pen presets</legend>
          <div className="flex flex-wrap gap-2">
            {PENS.map((p) => <Button key={p.v} type="button" className="min-h-11" variant={width === p.v ? "default" : "outline"} aria-pressed={width === p.v} onClick={() => setWidth(p.v)}>{p.label}</Button>)}
          </div>
        </fieldset>
      </div>
      {!colorOk && <p className="text-sm text-destructive" role="alert">That colour cannot be read. Type one such as #d21f3c or red.</p>}
      {!widthOk && <p className="text-sm text-destructive" role="alert">Use a thickness from {MIN_WIDTH} to {MAX_WIDTH} points.</p>}
      {full && <p className="text-sm text-destructive" role="alert">This file holds {MAX_STROKES.toLocaleString("en-US")} lines, which is the most one run takes. Save it, then carry on with the saved copy.</p>}

      <div className="flex flex-wrap items-center gap-2">
        <Button type="button" variant="outline" size="icon" className="min-h-11 min-w-11" aria-label="Previous page" disabled={pageNumber <= 1} onClick={() => goTo(pageNumber - 1)}><ChevronLeft className="h-4 w-4" aria-hidden="true" /></Button>
        <Label htmlFor={`${ids}-page`} className="sr-only">Page</Label>
        <Input id={`${ids}-page`} type="number" inputMode="numeric" min={1} max={pages} className="h-11 w-20" value={pageNumber} onChange={(e) => goTo(Number(e.target.value))} />
        <span className="text-sm text-muted-foreground">of {pages}</span>
        <Button type="button" variant="outline" size="icon" className="min-h-11 min-w-11" aria-label="Next page" disabled={pageNumber >= pages} onClick={() => goTo(pageNumber + 1)}><ChevronRight className="h-4 w-4" aria-hidden="true" /></Button>
        <Button type="button" className="min-h-11" variant={penOn ? "default" : "outline"} aria-pressed={penOn} onClick={() => setPenOn(!penOn)}>
          {penOn ? <Pencil className="mr-2 h-4 w-4" aria-hidden="true" /> : <Hand className="mr-2 h-4 w-4" aria-hidden="true" />} Pen
        </Button>
        <Button type="button" variant="outline" className="min-h-11" disabled={o.strokes.length === 0} onClick={() => set({ ...o, strokes: o.strokes.slice(0, -1) })}><Undo2 className="mr-2 h-4 w-4" aria-hidden="true" /> Undo</Button>
        <Button type="button" variant="outline" className="min-h-11" disabled={here.length === 0} onClick={() => set({ ...o, strokes: o.strokes.filter((s) => s.page !== pageNumber) })}><Trash2 className="mr-2 h-4 w-4" aria-hidden="true" /> Clear this page</Button>
      </div>
      <p className="text-sm text-muted-foreground" id={`${ids}-hint`}>
        {penOn ? "Draw on the page with a mouse, finger or pen. Switch Pen off to scroll the page by touch." : "Pen is off: touch scrolls the page. Switch Pen on to draw."} With a keyboard, move to the page, steer with the arrow keys (Shift for bigger steps) and press Space to put the pen down or lift it.
      </p>

      <div className="mx-auto w-full max-w-3xl overflow-hidden border border-border bg-background">
        <div
          role="application" tabIndex={0} aria-label={`Drawing area, page ${pageNumber}`} aria-describedby={`${ids}-hint`} data-testid="draw-surface"
          className={`relative w-full select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${penOn ? "touch-none cursor-crosshair" : ""}`}
          style={{ aspectRatio: shown ? `${shown.width} / ${shown.height}` : "1 / 1.414" }}
          onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={cancel}
          onKeyDown={onKey} onFocus={(e) => { if (e.currentTarget.matches(":focus-visible")) setKeyPen((p) => p ?? { x: 0.5, y: 0.5, down: false }); }} onBlur={leaveKeys}
        >
          {shown
            ? <img src={shown.url} alt={`Page ${pageNumber} of the PDF`} className="absolute inset-0 block h-full w-full" draggable={false} />
            : <p className="absolute inset-0 flex items-center justify-center text-sm text-muted-foreground" role="status">Loading page {pageNumber}...</p>}
          {shown && (
            // The drawing layer uses the page's own points, so a line is as thick on screen as it will be on the page.
            <svg className="pointer-events-none absolute inset-0 h-full w-full" viewBox={`0 0 ${shown.width} ${shown.height}`} preserveAspectRatio="none" aria-hidden="true" fill="none" strokeLinecap="round" strokeLinejoin="round">
              {here.map((s, i) => <path key={i} d={toPath(s.points, shown.width, shown.height)} stroke={paintable(s.color)} strokeWidth={s.width} />)}
              {live && <path d={toPath(live, shown.width, shown.height)} stroke={paintable(color)} strokeWidth={width} />}
              {keyPen && (
                <g stroke="hsl(var(--primary))" strokeWidth={Math.max(1, shown.width / 400)}>
                  <circle cx={keyPen.x * shown.width} cy={keyPen.y * shown.height} r={shown.width / 60} fill={keyPen.down ? "hsl(var(--primary) / 0.35)" : "none"} />
                  <path d={`M${keyPen.x * shown.width - shown.width / 30} ${keyPen.y * shown.height}h${shown.width / 15}M${keyPen.x * shown.width} ${keyPen.y * shown.height - shown.width / 30}v${shown.width / 15}`} />
                </g>
              )}
            </svg>
          )}
        </div>
      </div>
      <p className="text-sm text-foreground" role="status" data-testid="draw-count">
        {keyPen ? `${keyPen.down ? "Pen down" : "Pen up"}. ` : ""}
        {o.strokes.length === 0 ? "Nothing drawn yet." : `${o.strokes.length} ${o.strokes.length === 1 ? "line" : "lines"} drawn, ${here.length} on this page.`}
      </p>
      {drawnPages.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm text-muted-foreground">Pages with drawing:</span>
          {drawnPages.map((p) => <Button key={p} type="button" variant={p === pageNumber ? "default" : "outline"} className="min-h-11 min-w-11" aria-label={`Show page ${p}`} aria-current={p === pageNumber ? "page" : undefined} onClick={() => goTo(p)}>{p}</Button>)}
          <Button type="button" variant="ghost" className="min-h-11" onClick={() => set({ ...o, strokes: [] })}>Clear all pages</Button>
        </div>
      )}
      <p className="text-sm text-muted-foreground">The lines become part of the page, like ink, and cannot be removed afterwards. Keep your original file.</p>
    </div>
  );
}

const DrawOnPdfTool = () => (
  <ToolShell<DrawOnPdfOptions>
    config={config}
    icon={Pencil}
    colorClass="bg-role-document"
    loadEngine={() => import("./engine")}
    defaultOptions={{ strokes: [] }}
    reorderable={false}
    actionLabel={() => "Save drawing"}
    renderOptions={(o, set, files) => (files[0] ? <DrawPanel file={files[0]} o={o} set={set} /> : null)}
  />
);

export default DrawOnPdfTool;
