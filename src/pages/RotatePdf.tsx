import { useState } from "react";
import { RotateCw } from "lucide-react";
import { PDFDocument, degrees } from "pdf-lib";
import ToolPageLayout from "@/components/ToolPageLayout";
import FileUploadZone from "@/components/FileUploadZone";
import ProcessingView from "@/components/ProcessingView";
import DownloadResult from "@/components/DownloadResult";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { useToolRun } from "@/hooks/useToolRun";

type Stage = "upload" | "options" | "processing" | "done";

const RotatePdf = () => {
  const [file, setFile] = useState<File | null>(null);
  const [pageCount, setPageCount] = useState(0);
  const [rotations, setRotations] = useState<number[]>([]);
  const [stage, setStage] = useState<Stage>("upload");
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState<Uint8Array | null>(null);
  const { run } = useToolRun("Rotate PDF");

  const handleFileSelected = async (files: File[]) => {
    const f = files[0];
    if (!f) return;
    setFile(f);
    try {
      const bytes = new Uint8Array(await f.arrayBuffer());
      const doc = await PDFDocument.load(bytes);
      const count = doc.getPageCount();
      setPageCount(count);
      setRotations(new Array(count).fill(0));
      setStage("options");
    } catch (err) {
      console.error("Failed to load PDF:", err);
      toast.error("Failed to load this PDF. It may be corrupted or encrypted.");
    }
  };

  const rotateAll = (deg: number) => {
    setRotations((prev) => prev.map((r) => (r + deg) % 360));
  };

  const rotatePage = (index: number) => {
    setRotations((prev) => prev.map((r, i) => (i === index ? (r + 90) % 360 : r)));
  };

  const handleRotate = async () => {
    if (!file) return;
    setStage("processing");
    setProgress(10);
    const output = await run(async () => {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const doc = await PDFDocument.load(bytes);
      const pages = doc.getPages();
      pages.forEach((page, i) => {
        if (rotations[i] !== 0) {
          page.setRotation(degrees((page.getRotation().angle + rotations[i]) % 360));
        }
      });
      setProgress(80);
      const pdfBytes = await doc.save();
      setProgress(100);
      return pdfBytes;
    }, { bytesIn: file.size, errorToast: "Failed to rotate PDF pages. Please try another file." });
    if (output) { setResult(output); setStage("done"); }
    else { setStage("options"); }
  };

  const handleReset = () => {
    setFile(null);
    setPageCount(0);
    setRotations([]);
    setResult(null);
    setStage("upload");
  };

  return (
    <ToolPageLayout
      title="Rotate PDF"
      description="Rotate pages to the correct orientation"
      icon={RotateCw}
      colorClass="bg-tool-rotate"
    >
      {stage === "upload" && (
        <FileUploadZone
          accept=".pdf"
          onFilesSelected={handleFileSelected}
          label="Drop your PDF file here"
        />
      )}
      {stage === "options" && (
        <div className="space-y-6">
          <div className="rounded-xl border bg-card p-6">
            <p className="text-sm text-muted-foreground mb-4">
              <strong className="text-foreground">{file?.name}</strong> | {pageCount} pages
            </p>
            <div className="mb-4 flex gap-2">
              <Button variant="outline" size="sm" onClick={() => rotateAll(90)}>
                Rotate all +90°
              </Button>
              <Button variant="outline" size="sm" onClick={() => rotateAll(180)}>
                Rotate all 180°
              </Button>
              <Button variant="outline" size="sm" onClick={() => rotateAll(270)}>
                Rotate all -90°
              </Button>
            </div>
            <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 md:grid-cols-5">
              {rotations.map((rot, i) => (
                <button
                  key={i}
                  onClick={() => rotatePage(i)}
                  className="group flex flex-col items-center gap-1 rounded-lg border bg-muted/50 p-3 transition-colors hover:bg-muted"
                >
                  <div
                    className="flex h-16 w-12 items-center justify-center rounded border bg-background text-xs font-bold text-muted-foreground transition-transform"
                    style={{ transform: `rotate(${rot}deg)` }}
                  >
                    {i + 1}
                  </div>
                  <span className="text-xs text-muted-foreground">{rot}°</span>
                </button>
              ))}
            </div>
          </div>
          <div className="flex justify-center">
            <Button onClick={handleRotate} size="lg">Apply Rotation</Button>
          </div>
        </div>
      )}
      {stage === "processing" && <ProcessingView progress={progress} message="Rotating pages..." />}
      {stage === "done" && result && (
        <DownloadResult fileData={result} fileName={`rotated_${file?.name || "output.pdf"}`} onReset={handleReset} />
      )}
    </ToolPageLayout>
  );
};

export default RotatePdf;
