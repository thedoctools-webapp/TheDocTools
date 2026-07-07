import { useState } from "react";
import { Replace } from "lucide-react";
import * as pdfjsLib from "pdfjs-dist";
import { PDFDocument, rgb, StandardFonts } from "pdf-lib";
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

const ReplaceTextPdf = () => {
  const { run } = useToolRun("replace-text-pdf");
  const [file, setFile] = useState<File | null>(null);
  const [stage, setStage] = useState<Stage>("upload");
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState<Uint8Array | null>(null);
  const [searchText, setSearchText] = useState("");
  const [replaceText, setReplaceText] = useState("");

  const handleProcess = async () => {
    if (!file || !searchText) { toast.error("Enter search text"); return; }
    setStage("processing"); setProgress(10);
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const pdfJs = await pdfjsLib.getDocument({ data: bytes }).promise;
      const pdfDoc = await PDFDocument.load(bytes);
      const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
      const pages = pdfDoc.getPages();

      for (let i = 0; i < pdfJs.numPages; i++) {
        setProgress(10 + Math.round((i / pdfJs.numPages) * 80));
        const page = await pdfJs.getPage(i + 1);
        const textContent = await page.getTextContent();
        const pdfPage = pages[i];
        const { height } = pdfPage.getSize();

        for (const item of textContent.items) {
          const ti = item as any;
          if (ti.str && ti.str.includes(searchText)) {
            const tx = ti.transform;
            const x = tx[4];
            const y = tx[5];
            const fontSize = Math.sqrt(tx[0] * tx[0] + tx[1] * tx[1]);
            // White out old text
            pdfPage.drawRectangle({ x: x - 1, y: y - 2, width: ti.width + 2, height: fontSize + 4, color: rgb(1, 1, 1) });
            // Draw replacement
            const newStr = ti.str.replaceAll(searchText, replaceText);
            pdfPage.drawText(newStr, { x, y, size: fontSize, font, color: rgb(0, 0, 0) });
          }
        }
      }

      const pdfBytes = await pdfDoc.save();
      setResult(pdfBytes);
      setProgress(100);
      setStage("done");
    } catch {
      toast.error("Failed to replace text");
      setStage("options");
    }
  };

  const handleReset = () => { setFile(null); setResult(null); setStage("upload"); setProgress(0); setSearchText(""); setReplaceText(""); };

  return (
    <ToolPageLayout title="Replace Text in PDF" description="Search and replace text content in PDF pages" icon={Replace} colorClass="bg-tool-replace-text">
      {stage === "upload" && <FileUploadZone accept=".pdf" onFilesSelected={f => { setFile(f[0]); setStage("options"); }} label="Drop your PDF here" />}
      {stage === "options" && (
        <div className="space-y-6">
          <div className="rounded-xl border bg-card p-6 space-y-4">
            <p className="text-sm text-muted-foreground"><strong className="text-foreground">{file?.name}</strong></p>
            <div className="space-y-2">
              <Label>Search for</Label>
              <Input value={searchText} onChange={e => setSearchText(e.target.value)} placeholder="Text to find..." />
            </div>
            <div className="space-y-2">
              <Label>Replace with</Label>
              <Input value={replaceText} onChange={e => setReplaceText(e.target.value)} placeholder="Replacement text..." />
            </div>
          </div>
          <div className="flex justify-center"><Button onClick={handleProcess} size="lg">Replace Text</Button></div>
        </div>
      )}
      {stage === "processing" && <ProcessingView progress={progress} message="Replacing text..." />}
      {stage === "done" && result && <DownloadResult fileData={result} fileName={`replaced_${file?.name}`} onReset={handleReset} />}
      <HowToUseSection steps={["Upload a PDF", "Enter search and replacement text", "Click Replace Text", "Download the modified PDF"]} />
      <FAQSection />
    </ToolPageLayout>
  );
};

export default ReplaceTextPdf;
