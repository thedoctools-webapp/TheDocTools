import { useState, useRef } from "react";
import { PenTool } from "lucide-react";
import { PDFDocument } from "pdf-lib";
import ToolPageShell from "@/components/ToolPageShell";
import FileUploadZone from "@/components/FileUploadZone";
import ProcessingView from "@/components/ProcessingView";
import DownloadResult from "@/components/DownloadResult";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { useToolRun } from "@/hooks/useToolRun";
import { dataUrlToBytes } from "@/lib/dataUrl";

type Stage = "upload" | "sign" | "processing" | "done";

const SignPdf = () => {
  const { run } = useToolRun("sign-pdf");
  const [file, setFile] = useState<File | null>(null);
  const [stage, setStage] = useState<Stage>("upload");
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState<Uint8Array | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [isDrawing, setIsDrawing] = useState(false);

  const handleFileSelected = (files: File[]) => {
    if (files[0]) { setFile(files[0]); setStage("sign"); }
  };

  const startDrawing = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d")!;
    const rect = canvas.getBoundingClientRect();
    ctx.beginPath();
    ctx.moveTo(e.clientX - rect.left, e.clientY - rect.top);
    setIsDrawing(true);
  };

  const draw = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!isDrawing) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d")!;
    const rect = canvas.getBoundingClientRect();
    ctx.lineWidth = 2;
    ctx.lineCap = "round";
    ctx.strokeStyle = "#000";
    ctx.lineTo(e.clientX - rect.left, e.clientY - rect.top);
    ctx.stroke();
  };

  const stopDrawing = () => setIsDrawing(false);

  const clearCanvas = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d")!;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
  };

  const handleApply = async () => {
    if (!file || !canvasRef.current) return;
    // Read the signature BEFORE switching stages: the processing view unmounts
    // the canvas, so canvasRef would already be null inside the run callback.
    const signatureDataUrl = canvasRef.current.toDataURL("image/png");
    setStage("processing");
    setProgress(10);
    const out = await run(async () => {
      const signatureBytes = dataUrlToBytes(signatureDataUrl);

      const bytes = new Uint8Array(await file.arrayBuffer());
      const doc = await PDFDocument.load(bytes);
      const signatureImage = await doc.embedPng(signatureBytes);
      setProgress(50);

      const pages = doc.getPages();
      const lastPage = pages[pages.length - 1];
      const { width } = lastPage.getSize();
      const sigWidth = 150;
      const sigHeight = (signatureImage.height / signatureImage.width) * sigWidth;
      lastPage.drawImage(signatureImage, {
        x: width - sigWidth - 50,
        y: 50,
        width: sigWidth,
        height: sigHeight,
      });

      setProgress(80);
      return await doc.save();
    }, { bytesIn: file.size, errorToast: "Failed to apply signature. Please try again." });

    if (out) {
      setResult(out);
      setStage("done");
    } else {
      setStage("sign");
    }
  };

  const handleReset = () => { setFile(null); setResult(null); setStage("upload"); };

  return (
    <ToolPageShell title="Sign PDF" description="Draw your signature on a PDF" icon={PenTool} colorClass="bg-role-document">
      {stage === "upload" && <FileUploadZone accept=".pdf" onFilesSelected={handleFileSelected} label="Drop your PDF file here" />}
      {stage === "sign" && (
        <div className="space-y-6">
          <div className="rounded-xl border bg-card p-6 space-y-4">
            <p className="text-sm text-muted-foreground"><strong className="text-foreground">{file?.name}</strong> | Draw your signature below</p>
            <div className="rounded-lg border-2 border-dashed bg-background">
              <canvas
                ref={canvasRef}
                width={500}
                height={200}
                className="w-full cursor-crosshair"
                onMouseDown={startDrawing}
                onMouseMove={draw}
                onMouseUp={stopDrawing}
                onMouseLeave={stopDrawing}
              />
            </div>
            <Button variant="outline" size="sm" onClick={clearCanvas}>Clear</Button>
          </div>
          <div className="flex justify-center gap-3">
            <Button onClick={handleApply} size="lg">Apply Signature</Button>
          </div>
        </div>
      )}
      {stage === "processing" && <ProcessingView progress={progress} message="Applying signature..." />}
      {stage === "done" && result && <DownloadResult fileData={result} fileName={`signed_${file?.name}`} onReset={handleReset} />}
    </ToolPageShell>
  );
};

export default SignPdf;
