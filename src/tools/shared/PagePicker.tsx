// Shared UI pieces for page-based PDF tools: page count + thumbnail picker.
import { useEffect, useState } from "react";
import PdfThumbnailGrid from "@/components/PdfThumbnailGrid";

/** Reads the page count of a PDF on demand (null while reading, 0 if unreadable). */
export function usePdfPageCount(file: File | undefined) {
  const [count, setCount] = useState<number | null>(null);
  useEffect(() => {
    if (!file) return;
    let alive = true;
    setCount(null);
    (async () => {
      try {
        const { PDFDocument } = await import("pdf-lib");
        const doc = await PDFDocument.load(new Uint8Array(await file.arrayBuffer()));
        if (alive) setCount(doc.getPageCount());
      } catch {
        if (alive) setCount(0);
      }
    })();
    return () => { alive = false; };
  }, [file]);
  return count;
}

export function PagePicker({ file, pages, onChange, mode, hint }: {
  file: File;
  pages: number[];
  onChange: (pages: number[]) => void;
  mode: "include" | "exclude";
  hint: (picked: number, total: number) => string;
}) {
  const count = usePdfPageCount(file);
  if (count === null) return <p className="text-sm text-muted-foreground">Reading pages...</p>;
  if (count === 0) return <p className="text-sm text-muted-foreground">Pages could not be read. The file may be damaged or password protected.</p>;
  const selected = new Set(pages);
  const toggle = (i: number) => {
    const next = new Set(selected);
    if (next.has(i)) next.delete(i); else next.add(i);
    onChange([...next].sort((a, b) => a - b));
  };
  return (
    <div className="space-y-2">
      <p className="text-sm text-muted-foreground" aria-live="polite">{hint(selected.size, count)}</p>
      <PdfThumbnailGrid file={file} pageCount={count} selectedPages={selected} onTogglePage={toggle} selectionMode={mode} />
    </div>
  );
}
