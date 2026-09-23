import { useState, useRef, useCallback } from "react";
import { Camera } from "lucide-react";
import { PDFDocument } from "pdf-lib";
import ToolPageLayout from "@/components/ToolPageLayout";
import ProcessingView from "@/components/ProcessingView";
import DownloadResult from "@/components/DownloadResult";
import { Button } from "@/components/ui/button";
import { useToolRun } from "@/hooks/useToolRun";

type Stage = "capture" | "review" | "processing" | "done";

const ScanToPdf = () => {
  const { run } = useToolRun("scan-to-pdf");
  const [stage, setStage] = useState<Stage>("capture");
  const [captures, setCaptures] = useState<string[]>([]);
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState<Uint8Array | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [streaming, setStreaming] = useState(false);
  const streamRef = useRef<MediaStream | null>(null);

  const startCamera = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment", width: { ideal: 1920 }, height: { ideal: 1080 } },
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.play();
      }
      setStreaming(true);
    } catch (err) {
      console.error("Camera access denied:", err);
    }
  };

  const capturePhoto = () => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas) return;

    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext("2d")!;
    ctx.drawImage(video, 0, 0);
    const dataUrl = canvas.toDataURL("image/jpeg", 0.92);
    setCaptures((prev) => [...prev, dataUrl]);
  };

  // Photo upload fallback: works on desktops without a camera, and lets phone
  // users pick pages they already photographed. Everything stays in the browser.
  const addPhotos = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const added: string[] = [];
    for (const file of Array.from(files)) {
      if (!file.type.startsWith("image/")) continue;
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const img = new window.Image();
        const url = URL.createObjectURL(file);
        img.onload = () => {
          const canvas = document.createElement("canvas");
          canvas.width = img.naturalWidth;
          canvas.height = img.naturalHeight;
          const ctx = canvas.getContext("2d");
          if (!ctx) { reject(new Error("no canvas")); return; }
          ctx.fillStyle = "#ffffff";
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          ctx.drawImage(img, 0, 0);
          URL.revokeObjectURL(url);
          resolve(canvas.toDataURL("image/jpeg", 0.92));
        };
        img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("bad image")); };
        img.src = url;
      }).catch(() => "");
      if (dataUrl) added.push(dataUrl);
    }
    if (added.length) setCaptures((prev) => [...prev, ...added]);
  };

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setStreaming(false);
  };

  const goToReview = () => {
    stopCamera();
    setStage("review");
  };

  const removeCapture = (index: number) => {
    setCaptures((prev) => prev.filter((_, i) => i !== index));
  };

  const handleConvert = async () => {
    if (captures.length === 0) return;
    setStage("processing");
    setProgress(0);

    const totalBytes = captures.reduce((s, c) => s + Math.floor(c.length * 0.75), 0);
    const out = await run(async () => {
      const pdfDoc = await PDFDocument.create();

      for (let i = 0; i < captures.length; i++) {
        const response = await fetch(captures[i]);
        const imgBytes = new Uint8Array(await response.arrayBuffer());
        const image = await pdfDoc.embedJpg(imgBytes);
        const page = pdfDoc.addPage([image.width, image.height]);
        page.drawImage(image, { x: 0, y: 0, width: image.width, height: image.height });
        setProgress(Math.round(((i + 1) / captures.length) * 100));
      }

      return await pdfDoc.save();
    }, { bytesIn: totalBytes, errorToast: "Failed to build PDF from scans." });

    if (out) { setResult(out); setStage("done"); } else { setStage("review"); }
  };

  const handleReset = () => {
    setCaptures([]);
    setResult(null);
    setStage("capture");
    setProgress(0);
  };

  return (
    <ToolPageLayout title="Scan to PDF" description="Scan documents using your camera" icon={Camera} colorClass="bg-role-document">
      {stage === "capture" && (
        <div className="space-y-6">
          <div className="rounded-xl border bg-card p-6 space-y-4">
            {!streaming ? (
              <div className="flex flex-col items-center gap-4 py-8">
                <Camera className="h-16 w-16 text-muted-foreground" />
                <p className="text-muted-foreground">Use your camera to scan document pages</p>
                <Button onClick={startCamera} size="lg">Open Camera</Button>
                <div className="text-xs text-muted-foreground">or</div>
                <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border px-4 text-sm font-medium hover:bg-muted">
                  Upload photos instead
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    className="sr-only"
                    aria-label="Upload photos of document pages"
                    onChange={(e) => addPhotos(e.target.files)}
                  />
                </label>
              </div>
            ) : (
              <div className="space-y-4">
                <video ref={videoRef} className="w-full rounded-lg" autoPlay playsInline muted />
                <canvas ref={canvasRef} className="hidden" />
                <div className="flex justify-center gap-3">
                  <Button onClick={capturePhoto} size="lg">📸 Capture Page</Button>
                  {captures.length > 0 && (
                    <Button onClick={goToReview} variant="outline" size="lg">
                      Review ({captures.length})
                    </Button>
                  )}
                </div>
              </div>
            )}
            {captures.length > 0 && (
              <div className="grid grid-cols-4 gap-2">
                {captures.map((cap, i) => (
                  <div key={i} className="relative">
                    <img src={cap} alt={`Scan ${i + 1}`} className="rounded border w-full" />
                    <span className="absolute top-1 left-1 bg-primary text-primary-foreground text-xs px-1.5 rounded">{i + 1}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
          {captures.length > 0 && !streaming && (
            <div className="flex justify-center">
              <Button onClick={handleConvert} size="lg">Convert {captures.length} {captures.length === 1 ? "scan" : "scans"} to PDF</Button>
            </div>
          )}
        </div>
      )}
      {stage === "review" && (
        <div className="space-y-6">
          <div className="rounded-xl border bg-card p-6 space-y-4">
            <p className="text-sm text-muted-foreground">{captures.length} pages scanned. Click to remove</p>
            <div className="grid grid-cols-3 gap-3">
              {captures.map((cap, i) => (
                <button key={i} onClick={() => removeCapture(i)} className="relative group rounded-lg overflow-hidden border hover:border-destructive transition-colors">
                  <img src={cap} alt={`Scan ${i + 1}`} className="w-full" />
                  <div className="absolute inset-0 bg-destructive/20 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                    <span className="text-destructive-foreground font-bold text-sm">Remove</span>
                  </div>
                  <span className="absolute top-1 left-1 bg-primary text-primary-foreground text-xs px-1.5 rounded">{i + 1}</span>
                </button>
              ))}
            </div>
          </div>
          <div className="flex justify-center gap-3">
            <Button onClick={() => { setStage("capture"); startCamera(); }} variant="outline" size="lg">Scan More</Button>
            <Button onClick={handleConvert} size="lg">Convert to PDF</Button>
          </div>
        </div>
      )}
      {stage === "processing" && <ProcessingView progress={progress} message="Creating PDF from scans..." />}
      {stage === "done" && result && <DownloadResult fileData={result} fileName="scanned_document.pdf" onReset={handleReset} />}
    </ToolPageLayout>
  );
};

export default ScanToPdf;
