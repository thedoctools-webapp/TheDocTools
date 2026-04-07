import { useState } from "react";
import { Underline } from "lucide-react";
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

const UnderlinePdfText = () => {
  const [file, setFile] = useState<File | null>(null);
  const [stage, setStage] = useState<Stage>("upload");
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState<Uint8Array | null>(null);
  const [text, setText] = useState("");
  const [color, setColor] = useState("#ef4444");

  const handleFileSelected = (files: File[]) => { setFile(files[0]); setStage("options"); };

  const handleProcess = async () => {
    if (!file || !text) { toast.error("Enter text to underline."); return; }
    setStage("processing"); setProgress(20);
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
      const font = await doc.embedFont(StandardFonts.Helvetica);
      const hex = color.replace("#", "");
      const c = rgb(parseInt(hex.substring(0, 2), 16) / 255, parseInt(hex.substring(2, 4), 16) / 255, parseInt(hex.substring(4, 6), 16) / 255);
      // Add underlined text annotation at bottom of each page
      const pages = doc.getPages();
      for (const page of pages) {
        const { width } = page.getSize();
        const tw = font.widthOfTextAtSize(text, 10);
        page.drawText(text, { x: (width - tw) / 2, y: 40, size: 10, font, color: c });
        page.drawLine({ start: { x: (width - tw) / 2, y: 38 }, end: { x: (width + tw) / 2, y: 38 }, thickness: 1, color: c });
      }
      setProgress(80);
      setResult(await doc.save());
      setStage("done");
    } catch (err) {
      console.error(err);
      toast.error("Failed to add underline.");
      setStage("upload");
    }
  };

  const handleReset = () => { setFile(null); setResult(null); setStage("upload"); setText(""); };

  return (
    <ToolPageLayout title="Underline PDF Text" description="Add underlined text to PDF pages" icon={Underline} colorClass="bg-tool-highlight">
      {stage === "upload" && <FileUploadZone accept=".pdf" onFilesSelected={handleFileSelected} label="Drop your PDF file here" />}
      {stage === "options" && (
        <div className="space-y-4 py-6 max-w-sm mx-auto">
          <div><Label>Text to underline</Label><Input value={text} onChange={e => setText(e.target.value)} className="mt-1" /></div>
          <div><Label>Color</Label><Input type="color" value={color} onChange={e => setColor(e.target.value)} className="mt-1 h-10" /></div>
          <Button onClick={handleProcess} size="lg" className="w-full">Add Underline</Button>
        </div>
      )}
      {stage === "processing" && <ProcessingView progress={progress} message="Adding underlined text..." />}
      {stage === "done" && result && <DownloadResult fileData={result} fileName={`underlined_${file?.name}`} onReset={handleReset} />}
    </ToolPageLayout>
  );
};

export default UnderlinePdfText;
