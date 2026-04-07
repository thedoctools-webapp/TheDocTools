import { useState } from "react";
import { Strikethrough } from "lucide-react";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import ToolPageLayout from "@/components/ToolPageLayout";
import FileUploadZone from "@/components/FileUploadZone";
import ProcessingView from "@/components/ProcessingView";
import DownloadResult from "@/components/DownloadResult";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";

type Stage = "upload" | "options" | "processing" | "done";

const StrikethroughPdfText = () => {
  const [file, setFile] = useState<File | null>(null);
  const [stage, setStage] = useState<Stage>("upload");
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState<Uint8Array | null>(null);
  const [text, setText] = useState("");

  const handleFileSelected = (files: File[]) => { setFile(files[0]); setStage("options"); };

  const handleProcess = async () => {
    if (!file || !text) { toast.error("Enter text."); return; }
    setStage("processing"); setProgress(20);
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
      const font = await doc.embedFont(StandardFonts.Helvetica);
      const c = rgb(0.9, 0.1, 0.1);
      const pages = doc.getPages();
      for (const page of pages) {
        const { width } = page.getSize();
        const tw = font.widthOfTextAtSize(text, 10);
        const xPos = (width - tw) / 2;
        page.drawText(text, { x: xPos, y: 40, size: 10, font, color: c });
        page.drawLine({ start: { x: xPos, y: 44 }, end: { x: xPos + tw, y: 44 }, thickness: 1, color: c });
      }
      setProgress(80);
      setResult(await doc.save());
      setStage("done");
    } catch (err) {
      console.error(err);
      toast.error("Failed to add strikethrough.");
      setStage("upload");
    }
  };

  const handleReset = () => { setFile(null); setResult(null); setStage("upload"); setText(""); };

  return (
    <ToolPageLayout title="Strikethrough PDF Text" description="Add strikethrough text to PDF pages" icon={Strikethrough} colorClass="bg-tool-highlight">
      {stage === "upload" && <FileUploadZone accept=".pdf" onFilesSelected={handleFileSelected} label="Drop your PDF file here" />}
      {stage === "options" && (
        <div className="space-y-4 py-6 max-w-sm mx-auto">
          <div><Label>Text with strikethrough</Label><Input value={text} onChange={e => setText(e.target.value)} className="mt-1" /></div>
          <Button onClick={handleProcess} size="lg" className="w-full">Add Strikethrough</Button>
        </div>
      )}
      {stage === "processing" && <ProcessingView progress={progress} message="Adding strikethrough..." />}
      {stage === "done" && result && <DownloadResult fileData={result} fileName={`strikethrough_${file?.name}`} onReset={handleReset} />}
    </ToolPageLayout>
  );
};

export default StrikethroughPdfText;
