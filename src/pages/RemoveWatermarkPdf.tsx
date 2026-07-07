import { useState } from "react";
import { Eraser } from "lucide-react";
import * as pdfjsLib from "pdfjs-dist";
import { PDFDocument } from "pdf-lib";
import ToolPageLayout from "@/components/ToolPageLayout";
import FileUploadZone from "@/components/FileUploadZone";
import ProcessingView from "@/components/ProcessingView";
import DownloadResult from "@/components/DownloadResult";
import HowToUseSection from "@/components/HowToUseSection";
import FAQSection from "@/components/FAQSection";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { useToolRun } from "@/hooks/useToolRun";

pdfjsLib.GlobalWorkerOptions.workerSrc = `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js`;

type Stage = "upload" | "options" | "processing" | "done";

const RemoveWatermarkPdf = () => {
  const { run } = useToolRun("remove-watermark-pdf");
  const [file, setFile] = useState<File | null>(null);
  const [stage, setStage] = useState<Stage>("upload");
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState<Uint8Array | null>(null);

  const handleProcess = async () => {
    if (!file) return;
    setStage("processing");
    setProgress(5);
    const out = await run(async () => {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const pdfJs = await pdfjsLib.getDocument({ data: bytes }).promise;
      const totalPages = pdfJs.numPages;
      const newDoc = await PDFDocument.create();

      for (let i = 1; i <= totalPages; i++) {
        setProgress(5 + Math.round((i / totalPages) * 90));
        const page = await pdfJs.getPage(i);
        const viewport = page.getViewport({ scale: 2 });
        const canvas = document.createElement("canvas");
        canvas.width = viewport.width;
        canvas.height = viewport.height;
        const ctx = canvas.getContext("2d")!;
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        await page.render({ canvasContext: ctx, viewport, intent: "display" }).promise;
        const blob: Blob = await new Promise(r => canvas.toBlob(b => r(b!), "image/jpeg", 0.92));
        const imgBytes = new Uint8Array(await blob.arrayBuffer());
        const jpgImage = await newDoc.embedJpg(imgBytes);
        const origViewport = page.getViewport({ scale: 1 });
        const newPage = newDoc.addPage([origViewport.width, origViewport.height]);
        newPage.drawImage(jpgImage, { x: 0, y: 0, width: origViewport.width, height: origViewport.height });
      }

      const pdfBytes = await newDoc.save();
      setProgress(100);
      return pdfBytes;
    }, { bytesIn: file.size, errorToast: "Failed to process PDF" });

    if (out) {
      setResult(out);
      setStage("done");
    } else {
      setStage("options");
    }
  };

  const handleReset = () => { setFile(null); setResult(null); setStage("upload"); setProgress(0); };

  return (
    <ToolPageLayout title="Remove Watermark" description="Re-render PDF pages to strip watermark overlays" icon={Eraser} colorClass="bg-tool-remove-watermark">
      {stage === "upload" && <FileUploadZone accept=".pdf" onFilesSelected={f => { setFile(f[0]); setStage("options"); }} label="Drop your watermarked PDF here" />}
      {stage === "options" && (
        <div className="space-y-6">
          <div className="rounded-xl border bg-card p-6">
            <p className="text-sm text-muted-foreground"><strong className="text-foreground">{file?.name}</strong></p>
            <p className="mt-2 text-xs text-muted-foreground">Pages will be re-rendered at high quality, which removes overlay watermarks. Text-based watermarks embedded in content may persist.</p>
          </div>
          <div className="flex justify-center"><Button onClick={handleProcess} size="lg">Remove Watermark</Button></div>
        </div>
      )}
      {stage === "processing" && <ProcessingView progress={progress} message="Removing watermarks..." />}
      {stage === "done" && result && <DownloadResult fileData={result} fileName={`no_watermark_${file?.name}`} onReset={handleReset} />}
      <HowToUseSection steps={["Upload a PDF with watermarks", "Click Remove Watermark", "Download the cleaned PDF"]} />
      <FAQSection />
    </ToolPageLayout>
  );
};

export default RemoveWatermarkPdf;
