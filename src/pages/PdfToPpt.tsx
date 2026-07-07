import { useState } from "react";
import { Presentation, Download, RotateCcw } from "lucide-react";
import * as pdfjsLib from "pdfjs-dist";
import ToolPageLayout from "@/components/ToolPageLayout";
import FileUploadZone from "@/components/FileUploadZone";
import ProcessingView from "@/components/ProcessingView";
import { Button } from "@/components/ui/button";
import { saveAs } from "file-saver";
import { toast } from "sonner";
import { useToolRun } from "@/hooks/useToolRun";

pdfjsLib.GlobalWorkerOptions.workerSrc = `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js`;

type Stage = "upload" | "processing" | "done";

const PdfToPpt = () => {
  const { run } = useToolRun("pdf-to-ppt");
  const [file, setFile] = useState<File | null>(null);
  const [stage, setStage] = useState<Stage>("upload");
  const [progress, setProgress] = useState(0);
  const [images, setImages] = useState<string[]>([]);

  const handleFileSelected = async (files: File[]) => {
    const f = files[0];
    if (!f) return;
    setFile(f);
    setStage("processing");
    setProgress(10);

    const out = await run(async () => {
      const bytes = new Uint8Array(await f.arrayBuffer());
      const pdf = await pdfjsLib.getDocument({ data: bytes }).promise;
      const results: string[] = [];

      for (let i = 1; i <= pdf.numPages; i++) {
        const page = await pdf.getPage(i);
        const scale = 2;
        const viewport = page.getViewport({ scale });
        const canvas = document.createElement("canvas");
        canvas.width = viewport.width;
        canvas.height = viewport.height;
        const ctx = canvas.getContext("2d")!;
        await page.render({ canvasContext: ctx, viewport }).promise;
        results.push(canvas.toDataURL("image/png"));
        setProgress(10 + Math.round((i / pdf.numPages) * 85));
      }
      setProgress(100);
      return results;
    }, { bytesIn: f.size, errorToast: "Failed to convert this PDF. It may be corrupted or encrypted." });

    if (out) {
      setImages(out);
      setStage("done");
    } else {
      setStage("upload");
    }
  };

  const downloadAsHtml = () => {
    // Create an HTML presentation-like file that PowerPoint can import
    const slides = images.map((img, i) =>
      `<div style="page-break-after:always;text-align:center;padding:20px;">
        <img src="${img}" style="max-width:100%;max-height:700px;" alt="Slide ${i + 1}" />
      </div>`
    ).join("\n");

    const html = `<html><head><meta charset="utf-8"><title>Presentation</title></head><body>${slides}</body></html>`;
    const blob = new Blob([html], { type: "application/vnd.ms-powerpoint" });
    saveAs(blob, `${file?.name?.replace(".pdf", "") || "presentation"}.ppt`);
  };

  const downloadImages = () => {
    images.forEach((img, i) => {
      const link = document.createElement("a");
      link.href = img;
      link.download = `slide_${i + 1}.png`;
      link.click();
    });
  };

  const handleReset = () => { setFile(null); setImages([]); setStage("upload"); };

  return (
    <ToolPageLayout title="PDF to PowerPoint" description="Convert PDF to presentation slides" icon={Presentation} colorClass="bg-tool-pdf-ppt">
      {stage === "upload" && (
        <FileUploadZone accept=".pdf" onFilesSelected={handleFileSelected} label="Drop your PDF file here" sublabel="Each page becomes a slide" />
      )}
      {stage === "processing" && <ProcessingView progress={progress} message="Converting pages to slides..." />}
      {stage === "done" && (
        <div className="space-y-6">
          <p className="text-center text-sm text-muted-foreground">{images.length} slides ready</p>
          <div className="grid grid-cols-3 gap-3">
            {images.slice(0, 9).map((img, i) => (
              <div key={i} className="rounded-lg border overflow-hidden bg-muted">
                <img src={img} alt={`Slide ${i + 1}`} className="w-full" />
              </div>
            ))}
            {images.length > 9 && <div className="flex items-center justify-center rounded-lg border text-sm text-muted-foreground">+{images.length - 9} more</div>}
          </div>
          <div className="flex justify-center gap-3">
            <Button onClick={downloadAsHtml} size="lg" className="gap-2"><Download className="h-4 w-4" /> Download .PPT</Button>
            <Button onClick={downloadImages} variant="outline" size="lg" className="gap-2"><Download className="h-4 w-4" /> Download as Images</Button>
            <Button onClick={handleReset} variant="outline" size="lg" className="gap-2"><RotateCcw className="h-4 w-4" /> Process another</Button>
          </div>
        </div>
      )}
    </ToolPageLayout>
  );
};

export default PdfToPpt;
