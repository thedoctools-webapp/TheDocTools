import { useState, useRef } from "react";
import { Pencil } from "lucide-react";
import { PDFDocument, rgb } from "pdf-lib";
import * as pdfjsLib from "pdfjs-dist";
import ToolPageLayout from "@/components/ToolPageLayout";
import FileUploadZone from "@/components/FileUploadZone";
import DownloadResult from "@/components/DownloadResult";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";

pdfjsLib.GlobalWorkerOptions.workerSrc = `//cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjsLib.version}/pdf.worker.min.js`;

type Stage = "upload" | "draw" | "done";
type Point = { x: number; y: number };

const DrawOnPdf = () => {
  const [file, setFile] = useState<File | null>(null);
  const [stage, setStage] = useState<Stage>("upload");
  const [result, setResult] = useState<Uint8Array | null>(null);
  const [strokes, setStrokes] = useState<Point[][]>([]);
  const [currentStroke, setCurrentStroke] = useState<Point[]>([]);
  const [drawing, setDrawing] = useState(false);
  const [color, setColor] = useState("#000000");
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [canvasSize, setCanvasSize] = useState({ w: 0, h: 0 });
  const [pdfScale, setPdfScale] = useState({ sx: 1, sy: 1 });

  const handleFileSelected = async (files: File[]) => {
    const f = files[0]; if (!f) return;
    setFile(f);
    try {
      const bytes = new Uint8Array(await f.arrayBuffer());
      const doc = await pdfjsLib.getDocument({ data: bytes }).promise;
      const page = await doc.getPage(1);
      const vp = page.getViewport({ scale: 1.5 });
      setCanvasSize({ w: vp.width, h: vp.height });
      setPdfScale({ sx: page.getViewport({ scale: 1 }).width / vp.width, sy: page.getViewport({ scale: 1 }).height / vp.height });
      setStage("draw");
      setTimeout(async () => {
        const canvas = canvasRef.current;
        if (!canvas) return;
        canvas.width = vp.width;
        canvas.height = vp.height;
        const ctx = canvas.getContext("2d")!;
        await page.render({ canvasContext: ctx, viewport: vp }).promise;
      }, 100);
    } catch { toast.error("Failed to load PDF."); }
  };

  const getPos = (e: React.PointerEvent) => {
    const rect = canvasRef.current!.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  };

  const onPointerDown = (e: React.PointerEvent) => { setDrawing(true); setCurrentStroke([getPos(e)]); };
  const onPointerMove = (e: React.PointerEvent) => {
    if (!drawing) return;
    const p = getPos(e);
    setCurrentStroke(prev => [...prev, p]);
    const ctx = canvasRef.current?.getContext("2d");
    if (ctx && currentStroke.length > 0) {
      const last = currentStroke[currentStroke.length - 1];
      ctx.beginPath();
      ctx.strokeStyle = color;
      ctx.lineWidth = 2;
      ctx.moveTo(last.x, last.y);
      ctx.lineTo(p.x, p.y);
      ctx.stroke();
    }
  };
  const onPointerUp = () => { setDrawing(false); if (currentStroke.length > 1) setStrokes(prev => [...prev, currentStroke]); setCurrentStroke([]); };

  const handleSave = async () => {
    if (!file) return;
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
      const page = doc.getPages()[0];
      const { height } = page.getSize();
      const hex = color.replace("#", "");
      const c = rgb(parseInt(hex.substring(0, 2), 16) / 255, parseInt(hex.substring(2, 4), 16) / 255, parseInt(hex.substring(4, 6), 16) / 255);
      for (const stroke of strokes) {
        for (let i = 1; i < stroke.length; i++) {
          page.drawLine({
            start: { x: stroke[i - 1].x * pdfScale.sx, y: height - stroke[i - 1].y * pdfScale.sy },
            end: { x: stroke[i].x * pdfScale.sx, y: height - stroke[i].y * pdfScale.sy },
            thickness: 2, color: c,
          });
        }
      }
      setResult(await doc.save());
      setStage("done");
    } catch (err) {
      console.error(err);
      toast.error("Failed to save drawing.");
    }
  };

  const handleReset = () => { setFile(null); setResult(null); setStrokes([]); setStage("upload"); };

  return (
    <ToolPageLayout title="Draw on PDF" description="Freehand draw on your PDF pages" icon={Pencil} colorClass="bg-tool-sign">
      {stage === "upload" && <FileUploadZone accept=".pdf" onFilesSelected={handleFileSelected} label="Drop your PDF file here" />}
      {stage === "draw" && (
        <div className="space-y-4">
          <div className="flex items-center gap-4 justify-center">
            <Label>Pen Color</Label>
            <Input type="color" value={color} onChange={e => setColor(e.target.value)} className="w-16 h-8" />
            <Button onClick={() => { setStrokes([]); handleFileSelected([file!]); }}>Clear</Button>
            <Button onClick={handleSave}>Save PDF</Button>
          </div>
          <div className="flex justify-center overflow-auto">
            <canvas ref={canvasRef} className="border rounded-lg cursor-crosshair touch-none"
              onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerLeave={onPointerUp}
              style={{ width: Math.min(canvasSize.w, 700), height: Math.min(canvasSize.w, 700) * (canvasSize.h / canvasSize.w) }} />
          </div>
        </div>
      )}
      {stage === "done" && result && <DownloadResult fileData={result} fileName={`drawn_${file?.name}`} onReset={handleReset} />}
    </ToolPageLayout>
  );
};

export default DrawOnPdf;
