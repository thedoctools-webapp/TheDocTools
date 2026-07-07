import { useState } from "react";
import { ImageOff, Download } from "lucide-react";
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

const PdfToJpg = () => {
  const { run } = useToolRun("pdf-to-jpg");
  const [file, setFile] = useState<File | null>(null);
  const [stage, setStage] = useState<Stage>("upload");
  const [progress, setProgress] = useState(0);
  const [images, setImages] = useState<{ name: string; dataUrl: string }[]>([]);

  const handleFileSelected = async (files: File[]) => {
    const f = files[0];
    if (!f) return;
    setFile(f);
    setStage("processing");
    setProgress(0);

    const out = await run(async () => {
      const bytes = new Uint8Array(await f.arrayBuffer());
      const pdf = await pdfjsLib.getDocument({ data: bytes }).promise;
      const total = pdf.numPages;
      const results: { name: string; dataUrl: string }[] = [];

      for (let i = 1; i <= total; i++) {
        const page = await pdf.getPage(i);
        const scale = 2;
        const viewport = page.getViewport({ scale });
        const canvas = document.createElement("canvas");
        canvas.width = viewport.width;
        canvas.height = viewport.height;
        const ctx = canvas.getContext("2d")!;
        await page.render({ canvasContext: ctx, viewport }).promise;
        results.push({ name: `page_${i}.jpg`, dataUrl: canvas.toDataURL("image/jpeg", 0.92) });
        setProgress(Math.round((i / total) * 100));
      }
      return results;
    }, { bytesIn: f.size, errorToast: "Failed to convert this PDF. It may be corrupted or encrypted." });

    if (out) {
      setImages(out);
      setStage("done");
    } else {
      setStage("upload");
    }
  };

  const downloadImage = (img: { name: string; dataUrl: string }) => {
    const link = document.createElement("a");
    link.href = img.dataUrl;
    link.download = img.name;
    link.click();
  };

  const downloadAll = () => {
    images.forEach((img) => downloadImage(img));
  };

  const handleReset = () => {
    setFile(null);
    setImages([]);
    setStage("upload");
    setProgress(0);
  };

  return (
    <ToolPageLayout title="PDF to JPG" description="Extract images from your PDF files" icon={ImageOff} colorClass="bg-tool-pdf-jpg">
      {stage === "upload" && (
        <FileUploadZone accept=".pdf" onFilesSelected={handleFileSelected} label="Drop your PDF file here" sublabel="Convert each page to a JPG image" />
      )}
      {stage === "processing" && <ProcessingView progress={progress} message="Converting pages to images..." />}
      {stage === "done" && (
        <div className="space-y-6">
          <div className="flex justify-between items-center">
            <p className="text-sm text-muted-foreground">{images.length} pages converted</p>
            <div className="flex gap-2">
              <Button onClick={downloadAll} size="sm" className="gap-2"><Download className="h-4 w-4" /> Download All</Button>
              <Button onClick={handleReset} variant="outline" size="sm">Process another</Button>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
            {images.map((img, i) => (
              <button key={i} onClick={() => downloadImage(img)} className="group overflow-hidden rounded-xl border bg-card transition-shadow hover:shadow-lg">
                <img src={img.dataUrl} alt={`Page ${i + 1}`} className="w-full" />
                <p className="p-2 text-xs text-muted-foreground text-center">Page {i + 1}</p>
              </button>
            ))}
          </div>
        </div>
      )}
    </ToolPageLayout>
  );
};

export default PdfToJpg;
