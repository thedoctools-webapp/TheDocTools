import { useState } from "react";
import { Layers } from "lucide-react";
import { PDFDocument, rgb } from "pdf-lib";
import ToolPageLayout from "@/components/ToolPageLayout";
import FileUploadZone from "@/components/FileUploadZone";
import ProcessingView from "@/components/ProcessingView";
import DownloadResult from "@/components/DownloadResult";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";

type Stage = "upload" | "options" | "processing" | "done";

const AddBackgroundPdf = () => {
  const [file, setFile] = useState<File | null>(null);
  const [stage, setStage] = useState<Stage>("upload");
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState<Uint8Array | null>(null);
  const [color, setColor] = useState("#f0f4ff");

  const handleFileSelected = (files: File[]) => { setFile(files[0]); setStage("options"); };

  const handleProcess = async () => {
    if (!file) return;
    setStage("processing"); setProgress(20);
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
      const hex = color.replace("#", "");
      const r = parseInt(hex.substring(0, 2), 16) / 255;
      const g = parseInt(hex.substring(2, 4), 16) / 255;
      const b = parseInt(hex.substring(4, 6), 16) / 255;
      const pages = doc.getPages();
      for (const page of pages) {
        const { width, height } = page.getSize();
        page.drawRectangle({ x: 0, y: 0, width, height, color: rgb(r, g, b) });
      }
      setProgress(80);
      setResult(await doc.save());
      setStage("done");
    } catch (err) {
      console.error(err);
      toast.error("Failed to add background.");
      setStage("upload");
    }
  };

  const handleReset = () => { setFile(null); setResult(null); setStage("upload"); };

  return (
    <ToolPageLayout title="Add Background to PDF" description="Add a colored background to all PDF pages" icon={Layers} colorClass="bg-role-document">
      {stage === "upload" && <FileUploadZone accept=".pdf" onFilesSelected={handleFileSelected} label="Drop your PDF file here" />}
      {stage === "options" && (
        <div className="space-y-4 py-6 max-w-sm mx-auto">
          <div><Label>Background Color</Label><Input type="color" value={color} onChange={e => setColor(e.target.value)} className="mt-1 h-12" /></div>
          <Button onClick={handleProcess} size="lg" className="w-full">Add Background</Button>
        </div>
      )}
      {stage === "processing" && <ProcessingView progress={progress} message="Adding background..." />}
      {stage === "done" && result && <DownloadResult fileData={result} fileName={`bg_${file?.name}`} onReset={handleReset} />}
    </ToolPageLayout>
  );
};

export default AddBackgroundPdf;
