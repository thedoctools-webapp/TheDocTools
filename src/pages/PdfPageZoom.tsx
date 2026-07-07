import { useState, useCallback, useRef, useEffect } from "react";
import { ZoomIn } from "lucide-react";
import ToolPageLayout from "@/components/ToolPageLayout";
import FileUploadZone from "@/components/FileUploadZone";
import HowToUseSection from "@/components/HowToUseSection";
import FAQSection from "@/components/FAQSection";
import RelatedToolsGrid from "@/components/RelatedToolsGrid";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Slider } from "@/components/ui/slider";
import * as pdfjsLib from "pdfjs-dist";
import { useToolRun } from "@/hooks/useToolRun";

pdfjsLib.GlobalWorkerOptions.workerSrc = `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js`;

const PdfPageZoom = () => {
  const { run } = useToolRun("pdf-page-zoom");
  const [file, setFile] = useState<File | null>(null);
  const [zoom, setZoom] = useState(100);
  const [pageNum, setPageNum] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const pdfRef = useRef<any>(null);

  const renderPage = useCallback(async (num: number, z: number) => {
    if (!pdfRef.current || !canvasRef.current) return;
    const page = await pdfRef.current.getPage(num);
    const vp = page.getViewport({ scale: z / 100 * 1.5 });
    const canvas = canvasRef.current;
    canvas.width = vp.width;
    canvas.height = vp.height;
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    await page.render({ canvasContext: ctx, viewport: vp }).promise;
  }, []);

  const handleFile = useCallback(async (files: File[]) => {
    const f = files[0];
    if (!f) return;
    setFile(f);
    await run(async () => {
      const bytes = new Uint8Array(await f.arrayBuffer());
      const pdf = await pdfjsLib.getDocument({ data: bytes }).promise;
      pdfRef.current = pdf;
      setTotalPages(pdf.numPages);
      setPageNum(1);
      await renderPage(1, 100);
    }, { bytesIn: f.size, errorToast: "Failed to open this PDF." });
  }, [renderPage, run]);

  useEffect(() => { if (pdfRef.current) renderPage(pageNum, zoom); }, [pageNum, zoom, renderPage]);

  return (
    <ToolPageLayout title="PDF Page Zoom Tool" description="Zoom and navigate PDF pages with controls" icon={ZoomIn} colorClass="bg-tool-dev-json">
      <div className="mx-auto max-w-4xl space-y-8">
        {!file ? (
          <FileUploadZone accept=".pdf" onFilesSelected={handleFile} label="Drop your PDF here" />
        ) : (
          <div className="space-y-4">
            <div className="flex items-center gap-4">
              <span className="text-sm">Zoom: {zoom}%</span>
              <Slider value={[zoom]} onValueChange={([v]) => setZoom(v)} min={25} max={300} step={25} className="flex-1" />
            </div>
            <div className="flex items-center gap-2 justify-center">
              <Button variant="outline" size="sm" disabled={pageNum <= 1} onClick={() => setPageNum(p => p - 1)}>← Prev</Button>
              <span className="text-sm text-muted-foreground">Page {pageNum} of {totalPages}</span>
              <Button variant="outline" size="sm" disabled={pageNum >= totalPages} onClick={() => setPageNum(p => p + 1)}>Next →</Button>
            </div>
            <Card className="border-border/50 bg-card/50 overflow-auto">
              <CardContent className="p-4 flex justify-center">
                <canvas ref={canvasRef} className="rounded-lg" />
              </CardContent>
            </Card>
            <div className="flex justify-center">
              <Button variant="outline" onClick={() => { setFile(null); pdfRef.current = null; }}>Choose Another PDF</Button>
            </div>
          </div>
        )}
        <HowToUseSection steps={["Upload a PDF file", "Use zoom slider to magnify", "Navigate between pages"]} />
        <FAQSection toolName="PDF Page Zoom" />
        <RelatedToolsGrid currentToolHref="/pdf-page-zoom" />
      </div>
    </ToolPageLayout>
  );
};

export default PdfPageZoom;
