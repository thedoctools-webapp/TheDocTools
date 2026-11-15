import { useCallback, useEffect, useId, useRef, useState } from "react";
import { Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { usePdfPageCount } from "./PagePicker";
import { loadPdfJs } from "./pdfText";
import type { MaskPdfRegionsOptions, MaskRegion, ReplaceTextPdfOptions } from "./maskPdfRegions";

type RegionOptions = MaskPdfRegionsOptions | ReplaceTextPdfOptions;
type PdfRenderTask = { cancel: () => void; promise: Promise<void> };

function PageRegionPreview({ file, pageNumber, regions, onSelect }: {
  file: File;
  pageNumber: number;
  regions: RegionOptions["regions"];
  onSelect: (region: MaskRegion) => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState<{ width: number; height: number } | null>(null);
  const [drag, setDrag] = useState<{ left: number; top: number; width: number; height: number } | null>(null);
  const dragStart = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    let cancelled = false;
    let pdf: Awaited<ReturnType<Awaited<ReturnType<typeof loadPdfJs>>["getDocument"]>["promise"]> | undefined;
    let renderTask: PdfRenderTask | undefined;
    const drawPage = async () => {
      try {
        setSize(null);
        const lib = await loadPdfJs();
        const task = lib.getDocument({ data: new Uint8Array(await file.arrayBuffer()), isEvalSupported: false, useSystemFonts: false, verbosity: 0 } as Parameters<typeof lib.getDocument>[0]);
        pdf = await task.promise;
        if (cancelled || pageNumber > pdf.numPages) return;
        const page = await pdf.getPage(pageNumber);
        const base = page.getViewport({ scale: 1 });
        const viewport = page.getViewport({ scale: Math.min(1.2, 860 / base.width) });
        setSize({ width: base.width, height: base.height });
        const canvas = canvasRef.current;
        const context = canvas?.getContext("2d");
        if (!canvas || !context || cancelled) return;
        canvas.width = Math.max(1, Math.floor(viewport.width));
        canvas.height = Math.max(1, Math.floor(viewport.height));
        context.fillStyle = "white";
        context.fillRect(0, 0, canvas.width, canvas.height);
        renderTask = page.render({ canvasContext: context, viewport, annotationMode: lib.AnnotationMode.ENABLE_STORAGE });
        await renderTask.promise;
        page.cleanup();
      } catch {
        if (!cancelled) setSize(null);
      }
    };
    void drawPage();
    return () => {
      cancelled = true;
      renderTask?.cancel();
      void pdf?.destroy();
    };
  }, [file, pageNumber]);

  const normalizedPoint = (event: React.PointerEvent<HTMLDivElement>) => {
    const bounds = boxRef.current?.getBoundingClientRect();
    if (!bounds || bounds.width <= 0 || bounds.height <= 0) return null;
    return {
      x: Math.min(1, Math.max(0, (event.clientX - bounds.left) / bounds.width)),
      y: Math.min(1, Math.max(0, (event.clientY - bounds.top) / bounds.height)),
    };
  };
  const pointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!size) return;
    const point = normalizedPoint(event);
    if (!point) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    dragStart.current = point;
    setDrag({ left: point.x, top: point.y, width: 0, height: 0 });
  };
  const pointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!dragStart.current) return;
    const point = normalizedPoint(event);
    const start = dragStart.current;
    if (!point) return;
    setDrag({ left: Math.min(start.x, point.x), top: Math.min(start.y, point.y), width: Math.abs(point.x - start.x), height: Math.abs(point.y - start.y) });
  };
  const pointerUp = (event: React.PointerEvent<HTMLDivElement>) => {
    const start = dragStart.current;
    const point = normalizedPoint(event);
    if (!start || !point || !size) return;
    dragStart.current = null;
    const left = Math.min(start.x, point.x);
    const right = Math.max(start.x, point.x);
    const top = Math.min(start.y, point.y);
    const bottom = Math.max(start.y, point.y);
    if (right - left < 0.006 || bottom - top < 0.006) { setDrag(null); return; }
    onSelect({ page: pageNumber, x: left * size.width, y: (1 - bottom) * size.height, width: (right - left) * size.width, height: (bottom - top) * size.height });
    setDrag(null);
  };
  const pageRegions = regions.filter((region) => region.page === pageNumber);

  return (
    <div className="space-y-2">
      <p className="text-sm font-medium" id="region-preview-hint">Page {pageNumber} | Drag across the visible area to select a region.</p>
      {size === null && <p className="text-sm text-muted-foreground" role="status">Loading page preview...</p>}
      <div ref={boxRef} className="relative mx-auto w-full max-w-3xl touch-none select-none overflow-hidden border border-border bg-background" onPointerDown={pointerDown} onPointerMove={pointerMove} onPointerUp={pointerUp} onPointerCancel={pointerUp} aria-describedby="region-preview-hint">
        <canvas ref={canvasRef} aria-label={`PDF page ${pageNumber} preview`} className="block h-auto w-full" />
        {pageRegions.map((region, index) => (
          <div key={index} className="pointer-events-none absolute border-2 border-primary bg-primary/20" style={{ left: `${(region.x / (size?.width ?? 1)) * 100}%`, top: `${(1 - (region.y + region.height) / (size?.height ?? 1)) * 100}%`, width: `${(region.width / (size?.width ?? 1)) * 100}%`, height: `${(region.height / (size?.height ?? 1)) * 100}%` }} aria-hidden="true" />
        ))}
        {drag && <div className="pointer-events-none absolute border-2 border-warning bg-warning/20" style={{ left: `${drag.left * 100}%`, top: `${drag.top * 100}%`, width: `${drag.width * 100}%`, height: `${drag.height * 100}%` }} aria-hidden="true" />}
      </div>
    </div>
  );
}

export default function MaskPdfRegionsPanel<O extends RegionOptions>({ file, options, setOptions, noun, replacement = false }: {
  file: File;
  options: O;
  setOptions: (options: O) => void;
  noun: string;
  replacement?: boolean;
}) {
  const pageCount = usePdfPageCount(file);
  const ids = useId();
  const [previewPage, setPreviewPage] = useState(1);
  const update = (index: number, patch: Partial<MaskRegion>) => setOptions({
    ...options,
    regions: options.regions.map((region, regionIndex) => regionIndex === index ? { ...region, ...patch } : region),
  } as O);
  const addSelectedRegion = useCallback((region: MaskRegion) => {
    if (options.regions.length >= 100) return;
    const next = replacement ? { ...region, replacementText: "", fontSize: 12 } : region;
    setOptions({ ...options, regions: [...options.regions, next] } as O);
  }, [options, replacement, setOptions]);
  return (
    <div className="space-y-4">
      {pageCount === null && <p className="text-sm text-muted-foreground" role="status">Reading PDF pages...</p>}
      {pageCount === 0 && <p className="text-sm text-destructive" role="alert">The PDF pages could not be read. If it is password-protected, unlock it first.</p>}
      <p className="text-sm text-muted-foreground">Select each region directly on the page preview. Selected regions are covered with white. Every page is flattened to an image, so text and page elements will no longer be selectable or searchable.</p>
      {pageCount !== null && pageCount > 0 && (
        <>
          <div className="flex flex-wrap items-center gap-3"><Label htmlFor={`${ids}-preview-page`}>Preview page</Label><Input id={`${ids}-preview-page`} type="number" min={1} max={pageCount} value={previewPage} onChange={(event) => setPreviewPage(Math.min(pageCount, Math.max(1, Number(event.target.value) || 1)))} className="min-h-11 w-28" /><Button type="button" variant="outline" className="min-h-11" disabled={options.regions.length >= 100} onClick={() => addSelectedRegion({ page: previewPage, x: 0, y: 0, width: 144, height: 36 })}>Add region by coordinates</Button></div>
          <PageRegionPreview file={file} pageNumber={previewPage} regions={options.regions} onSelect={addSelectedRegion} />
        </>
      )}
      {options.regions.length === 0 && <p className="text-sm font-medium text-warning" role="status">Draw on the page preview or add a region by coordinates. This tool does not detect {noun} automatically.</p>}
      <ol className="space-y-3" aria-label={`Selected ${noun} regions`}>
      {options.regions.map((region, index) => (
          <li key={`${ids}-${index}`} className="space-y-3 rounded-md border border-border p-4">
            <div className="flex items-center justify-between gap-2"><h3 className="text-sm font-semibold">Region {index + 1}</h3><Button type="button" variant="ghost" size="icon" className="min-h-11 min-w-11" aria-label={`Remove region ${index + 1}`} onClick={() => setOptions({ regions: options.regions.filter((_, item) => item !== index) })}><X className="h-4 w-4" aria-hidden="true" /></Button></div>
            <div className={`grid grid-cols-2 gap-3 ${replacement ? "sm:grid-cols-3" : "sm:grid-cols-5"}`}>
              {([
                ["page", "Page", 1], ["x", "X position", 0], ["y", "Y position", 0], ["width", "Width", 144], ["height", "Height", 36],
              ] as const).map(([key, label, minimum]) => (
                <div key={key} className="space-y-2"><Label htmlFor={`${ids}-${index}-${key}`}>{label}</Label><Input id={`${ids}-${index}-${key}`} type="number" min={minimum} max={key === "page" ? pageCount ?? undefined : undefined} step={1} inputMode="numeric" value={region[key]} onChange={(event) => update(index, { [key]: Number(event.target.value) } as Partial<MaskRegion>)} className="min-h-11" /></div>
              ))}
            </div>
            {replacement && "replacementText" in region && (
              <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_8rem]">
                <div className="space-y-2"><Label htmlFor={`${ids}-${index}-replacement`}>Replacement text</Label><Textarea id={`${ids}-${index}-replacement`} rows={2} maxLength={2000} value={region.replacementText} onChange={(event) => setOptions({ ...options, regions: options.regions.map((item, itemIndex) => itemIndex === index && "replacementText" in item ? { ...item, replacementText: event.target.value } : item) as ReplaceTextPdfOptions["regions"] } as O)} placeholder="Text to place over the covered area" /></div>
                <div className="space-y-2"><Label htmlFor={`${ids}-${index}-size`}>Font size</Label><Input id={`${ids}-${index}-size`} type="number" min={6} max={72} step={1} inputMode="numeric" value={region.fontSize} onChange={(event) => setOptions({ ...options, regions: options.regions.map((item, itemIndex) => itemIndex === index && "fontSize" in item ? { ...item, fontSize: Number(event.target.value) } : item) as ReplaceTextPdfOptions["regions"] } as O)} className="min-h-11" /></div>
              </div>
            )}
          </li>
        ))}
      </ol>
      <Button type="button" variant="outline" className="min-h-11" disabled={options.regions.length >= 100 || pageCount === 0} onClick={() => addSelectedRegion({ page: previewPage, x: 0, y: 0, width: 144, height: 36 })}><Plus className="mr-2 h-4 w-4" aria-hidden="true" /> Add {noun} region</Button>
    </div>
  );
}