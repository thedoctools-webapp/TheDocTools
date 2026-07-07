import { useState } from "react";
import { Highlighter } from "lucide-react";
import * as pdfjsLib from "pdfjs-dist";
import { PDFDocument, rgb } from "pdf-lib";
import ToolPageLayout from "@/components/ToolPageLayout";
import FileUploadZone from "@/components/FileUploadZone";
import ProcessingView from "@/components/ProcessingView";
import DownloadResult from "@/components/DownloadResult";
import HowToUseSection from "@/components/HowToUseSection";
import FAQSection from "@/components/FAQSection";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { useToolRun } from "@/hooks/useToolRun";

pdfjsLib.GlobalWorkerOptions.workerSrc = `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js`;

type Stage = "upload" | "options" | "processing" | "done";

const HighlightPdf = () => {
  const { run } = useToolRun("highlight-pdf");
  const [file, setFile] = useState<File | null>(null);
  const [stage, setStage] = useState<Stage>("upload");
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState<Uint8Array | null>(null);
  const [highlightText, setHighlightText] = useState("");

  const handleProcess = async () => {
    if (!file || !highlightText) { toast.error("Enter text to highlight"); return; }
    setStage("processing"); setProgress(10);
    const out = await run(async () => {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const pdfJs = await pdfjsLib.getDocument({ data: bytes }).promise;
      const pdfDoc = await PDFDocument.load(bytes);
      const pages = pdfDoc.getPages();
      let highlightCount = 0;
      for (let i = 0; i < pdfJs.numPages; i++) {
        setProgress(10 + Math.round((i / pdfJs.numPages) * 80));
        const page = await pdfJs.getPage(i + 1);
        const textContent = await page.getTextContent();
        const pdfPage = pages[i];
        for (const item of textContent.items) {
          const ti = item as any;
          if (ti.str && ti.str.toLowerCase().includes(highlightText.toLowerCase())) {
            const tx = ti.transform;
            const fontSize = Math.sqrt(tx[0] * tx[0] + tx[1] * tx[1]);
            pdfPage.drawRectangle({
              x: tx[4] - 1, y: tx[5] - 2,
              width: ti.width + 2, height: fontSize + 4,
              color: rgb(1, 1, 0), opacity: 0.35,
            });
            highlightCount++;
          }
        }
      }
      const pdfBytes = await pdfDoc.save();
      toast.success(`Highlighted ${highlightCount} occurrences`);
      return pdfBytes;
    }, { bytesIn: file.size, errorToast: "Failed to highlight PDF" });
    if (out) { setResult(out); setProgress(100); setStage("done"); }
    else { setStage("options"); }
  };

  const handleReset = () => { setFile(null); setResult(null); setStage("upload"); setProgress(0); setHighlightText(""); };

  return (
    <ToolPageLayout title="Highlight PDF" description="Highlight matching text with a yellow marker" icon={Highlighter} colorClass="bg-tool-highlight">
      {stage === "upload" && <FileUploadZone accept=".pdf" onFilesSelected={f => { setFile(f[0]); setStage("options"); }} label="Drop your PDF here" />}
      {stage === "options" && (
        <div className="space-y-6">
          <div className="rounded-xl border bg-card p-6 space-y-4">
            <p className="text-sm text-muted-foreground"><strong className="text-foreground">{file?.name}</strong></p>
            <div className="space-y-2">
              <Label>Text to highlight</Label>
              <Input value={highlightText} onChange={e => setHighlightText(e.target.value)} placeholder="Enter text to highlight..." />
            </div>
          </div>
          <div className="flex justify-center"><Button onClick={handleProcess} size="lg">Highlight PDF</Button></div>
        </div>
      )}
      {stage === "processing" && <ProcessingView progress={progress} message="Highlighting text..." />}
      {stage === "done" && result && <DownloadResult fileData={result} fileName={`highlighted_${file?.name}`} onReset={handleReset} />}
      <HowToUseSection steps={["Upload a PDF", "Enter the text you want to highlight", "Click Highlight PDF", "Download the highlighted PDF"]} />
      <FAQSection />
    </ToolPageLayout>
  );
};

export default HighlightPdf;
