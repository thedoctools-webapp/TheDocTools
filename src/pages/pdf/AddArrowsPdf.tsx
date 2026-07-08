import { useState } from "react";
import { ArrowRight } from "lucide-react";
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

const AddArrowsPdf = () => {
  const [file, setFile] = useState<File | null>(null);
  const [stage, setStage] = useState<Stage>("upload");
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState<Uint8Array | null>(null);
  const [pageNum, setPageNum] = useState("1");
  const [x1, setX1] = useState("100");
  const [y1, setY1] = useState("400");
  const [x2, setX2] = useState("300");
  const [y2, setY2] = useState("400");
  const [color, setColor] = useState("#ef4444");

  const handleFileSelected = (files: File[]) => { setFile(files[0]); setStage("options"); };

  const handleProcess = async () => {
    if (!file) return;
    setStage("processing"); setProgress(20);
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
      const hex = color.replace("#", "");
      const c = rgb(parseInt(hex.substring(0, 2), 16) / 255, parseInt(hex.substring(2, 4), 16) / 255, parseInt(hex.substring(4, 6), 16) / 255);
      const pi = Math.min(Math.max(0, parseInt(pageNum) - 1), doc.getPageCount() - 1);
      const page = doc.getPages()[pi];
      const sx = Number(x1), sy = Number(y1), ex = Number(x2), ey = Number(y2);
      // Main line
      page.drawLine({ start: { x: sx, y: sy }, end: { x: ex, y: ey }, thickness: 2, color: c });
      // Arrowhead
      const angle = Math.atan2(ey - sy, ex - sx);
      const headLen = 15;
      page.drawLine({ start: { x: ex, y: ey }, end: { x: ex - headLen * Math.cos(angle - 0.5), y: ey - headLen * Math.sin(angle - 0.5) }, thickness: 2, color: c });
      page.drawLine({ start: { x: ex, y: ey }, end: { x: ex - headLen * Math.cos(angle + 0.5), y: ey - headLen * Math.sin(angle + 0.5) }, thickness: 2, color: c });
      setProgress(80);
      setResult(await doc.save());
      setStage("done");
    } catch (err) {
      console.error(err);
      toast.error("Failed to add arrow.");
      setStage("upload");
    }
  };

  const handleReset = () => { setFile(null); setResult(null); setStage("upload"); };

  return (
    <ToolPageLayout title="Add Arrows to PDF" description="Draw arrow annotations on PDF pages" icon={ArrowRight} colorClass="bg-role-document">
      {stage === "upload" && <FileUploadZone accept=".pdf" onFilesSelected={handleFileSelected} label="Drop your PDF file here" />}
      {stage === "options" && (
        <div className="space-y-4 py-6 max-w-md mx-auto">
          <div className="grid grid-cols-2 gap-4">
            <div><Label>Page</Label><Input type="number" min={1} value={pageNum} onChange={e => setPageNum(e.target.value)} /></div>
            <div><Label>Color</Label><Input type="color" value={color} onChange={e => setColor(e.target.value)} className="h-10" /></div>
            <div><Label>Start X</Label><Input type="number" value={x1} onChange={e => setX1(e.target.value)} /></div>
            <div><Label>Start Y</Label><Input type="number" value={y1} onChange={e => setY1(e.target.value)} /></div>
            <div><Label>End X</Label><Input type="number" value={x2} onChange={e => setX2(e.target.value)} /></div>
            <div><Label>End Y</Label><Input type="number" value={y2} onChange={e => setY2(e.target.value)} /></div>
          </div>
          <Button onClick={handleProcess} size="lg" className="w-full">Add Arrow</Button>
        </div>
      )}
      {stage === "processing" && <ProcessingView progress={progress} message="Drawing arrow..." />}
      {stage === "done" && result && <DownloadResult fileData={result} fileName={`arrows_${file?.name}`} onReset={handleReset} />}
    </ToolPageLayout>
  );
};

export default AddArrowsPdf;
