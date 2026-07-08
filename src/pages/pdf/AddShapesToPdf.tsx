import { useState } from "react";
import { Pentagon } from "lucide-react";
import { PDFDocument, rgb } from "pdf-lib";
import ToolPageLayout from "@/components/ToolPageLayout";
import FileUploadZone from "@/components/FileUploadZone";
import ProcessingView from "@/components/ProcessingView";
import DownloadResult from "@/components/DownloadResult";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";

type Stage = "upload" | "options" | "processing" | "done";

const AddShapesToPdf = () => {
  const [file, setFile] = useState<File | null>(null);
  const [stage, setStage] = useState<Stage>("upload");
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState<Uint8Array | null>(null);
  const [shape, setShape] = useState("rectangle");
  const [color, setColor] = useState("#3b82f6");
  const [pageNum, setPageNum] = useState("1");
  const [x, setX] = useState("100");
  const [y, setY] = useState("400");
  const [size, setSize] = useState("100");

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
      const s = Number(size);
      const px = Number(x);
      const py = Number(y);
      if (shape === "rectangle") {
        page.drawRectangle({ x: px, y: py, width: s, height: s * 0.6, color: c, opacity: 0.7 });
      } else if (shape === "circle") {
        page.drawCircle({ x: px + s / 2, y: py + s / 2, size: s / 2, color: c, opacity: 0.7 });
      } else if (shape === "line") {
        page.drawLine({ start: { x: px, y: py }, end: { x: px + s, y: py }, thickness: 3, color: c, opacity: 0.7 });
      }
      setProgress(80);
      setResult(await doc.save());
      setStage("done");
    } catch (err) {
      console.error(err);
      toast.error("Failed to add shape.");
      setStage("upload");
    }
  };

  const handleReset = () => { setFile(null); setResult(null); setStage("upload"); };

  return (
    <ToolPageLayout title="Add Shapes to PDF" description="Draw rectangles, circles, and lines on PDF pages" icon={Pentagon} colorClass="bg-role-document">
      {stage === "upload" && <FileUploadZone accept=".pdf" onFilesSelected={handleFileSelected} label="Drop your PDF file here" />}
      {stage === "options" && (
        <div className="space-y-4 py-6 max-w-md mx-auto">
          <div><Label>Shape</Label>
            <Select value={shape} onValueChange={setShape}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="rectangle">Rectangle</SelectItem>
                <SelectItem value="circle">Circle</SelectItem>
                <SelectItem value="line">Line</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div><Label>Page</Label><Input type="number" min={1} value={pageNum} onChange={e => setPageNum(e.target.value)} /></div>
            <div><Label>Size</Label><Input type="number" min={10} value={size} onChange={e => setSize(e.target.value)} /></div>
            <div><Label>X</Label><Input type="number" value={x} onChange={e => setX(e.target.value)} /></div>
            <div><Label>Y</Label><Input type="number" value={y} onChange={e => setY(e.target.value)} /></div>
          </div>
          <div><Label>Color</Label><Input type="color" value={color} onChange={e => setColor(e.target.value)} className="h-10" /></div>
          <Button onClick={handleProcess} size="lg" className="w-full">Add Shape</Button>
        </div>
      )}
      {stage === "processing" && <ProcessingView progress={progress} message="Drawing shape..." />}
      {stage === "done" && result && <DownloadResult fileData={result} fileName={`shapes_${file?.name}`} onReset={handleReset} />}
    </ToolPageLayout>
  );
};

export default AddShapesToPdf;
