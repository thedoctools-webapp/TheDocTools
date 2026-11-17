import { useState, useEffect, useRef, useCallback } from "react";
import { loadPdfJs } from "@/tools/shared/pdfText";
import { cn } from "@/lib/utils";
import { Loader2 } from "lucide-react";
interface PdfThumbnailGridProps {
  file: File;
  pageCount: number;
  selectedPages?: Set<number>;
  onTogglePage?: (pageIndex: number) => void;
  selectionMode?: "include" | "exclude";
  className?: string;
}

const PdfThumbnailGrid = ({
  file,
  pageCount,
  selectedPages = new Set(),
  onTogglePage,
  selectionMode = "include",
  className,
}: PdfThumbnailGridProps) => {
  const [thumbnails, setThumbnails] = useState<Map<number, string>>(new Map());
  const [loading, setLoading] = useState(true);
  const containerRef = useRef<HTMLDivElement>(null);

  const renderThumbnails = useCallback(async () => {
    setLoading(true);
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const pdfjsLib = await loadPdfJs();
      const pdf = await pdfjsLib.getDocument({ data: bytes }).promise;
      const thumbMap = new Map<number, string>();

      // Render in batches of 6 for performance
      const batchSize = 6;
      for (let start = 0; start < pageCount; start += batchSize) {
        const batch = Array.from({ length: Math.min(batchSize, pageCount - start) }, (_, i) => start + i);
        await Promise.all(batch.map(async (i) => {
          const page = await pdf.getPage(i + 1);
          const vp = page.getViewport({ scale: 0.3 });
          const canvas = document.createElement("canvas");
          canvas.width = Math.round(vp.width);
          canvas.height = Math.round(vp.height);
          const ctx = canvas.getContext("2d")!;
          ctx.fillStyle = "#ffffff";
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          await page.render({ canvasContext: ctx, viewport: vp }).promise;
          thumbMap.set(i, canvas.toDataURL("image/jpeg", 0.6));
        }));
        setThumbnails(new Map(thumbMap));
      }
    } catch (err) {
      console.error("Failed to render thumbnails:", err);
    } finally {
      setLoading(false);
    }
  }, [file, pageCount]);

  useEffect(() => {
    renderThumbnails();
  }, [renderThumbnails]);

  const isSelected = (i: number) => selectedPages.has(i);

  return (
    <div ref={containerRef} className={cn("grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 gap-3", className)}>
      {Array.from({ length: pageCount }, (_, i) => (
        <button
          key={i}
          type="button"
          aria-label={`Page ${i + 1}`}
          aria-pressed={isSelected(i)}
          onClick={() => onTogglePage?.(i)}
          className={cn(
            "group relative flex flex-col items-center rounded-lg border-2 overflow-hidden transition-all duration-200",
            isSelected(i) 
              ? selectionMode === "exclude"
                ? "border-destructive bg-destructive/5 opacity-60"
                : "border-primary bg-primary/5 ring-2 ring-primary/20"
              : "border-border bg-card hover:border-muted-foreground/30 hover:shadow-md"
          )}
        >
          <div className="relative w-full aspect-[3/4] bg-muted/30">
            {thumbnails.has(i) ? (
              <img
                src={thumbnails.get(i)!}
                alt={`Page ${i + 1}`}
                className="w-full h-full object-contain"
              />
            ) : (
              <div className="absolute inset-0 flex items-center justify-center">
                <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
              </div>
            )}
            {isSelected(i) && selectionMode === "exclude" && (
              <div className="absolute inset-0 bg-destructive/10 flex items-center justify-center">
                <div className="w-8 h-0.5 bg-destructive rotate-45 absolute" />
                <div className="w-8 h-0.5 bg-destructive -rotate-45 absolute" />
              </div>
            )}
          </div>
          <div className={cn(
            "w-full py-1.5 text-center text-xs font-medium transition-colors",
            isSelected(i)
              ? selectionMode === "exclude" ? "text-destructive" : "text-primary"
              : "text-muted-foreground group-hover:text-foreground"
          )}>
            {i + 1}
          </div>
        </button>
      ))}
      {loading && thumbnails.size === 0 && (
        <div className="col-span-full flex items-center justify-center py-8">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground mr-2" />
          <span className="text-sm text-muted-foreground">Rendering page thumbnails...</span>
        </div>
      )}
    </div>
  );
};

export default PdfThumbnailGrid;
