import { useState } from "react";
import { RotateCw } from "lucide-react";
import { PDFDocument, degrees } from "pdf-lib";
import ToolPageShell from "@/components/ToolPageShell";
import FileUploadZone from "@/components/FileUploadZone";
import ProcessingView from "@/components/ProcessingView";
import DownloadResult from "@/components/DownloadResult";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { useToolRun } from "@/hooks/useToolRun";
import BatchModeTabs, { type BatchMode } from "@/components/tool/BatchModeTabs";
import { BatchRunner } from "@/components/tool/BatchRunner";

type Stage = "upload" | "options" | "processing" | "done";

/** rotations[i] applies to page i; a single number applies to every page. */
const applyRotation = async (bytes: Uint8Array, rotations: number[] | number) => {
  const doc = await PDFDocument.load(bytes);
  doc.getPages().forEach((page, i) => {
    const r = typeof rotations === "number" ? rotations : rotations[i] ?? 0;
    if (r !== 0) page.setRotation(degrees((page.getRotation().angle + r) % 360));
  });
  return await doc.save();
};

const BATCH_ANGLES = [
  { value: 90, label: "+90° (clockwise)" },
  { value: 180, label: "180°" },
  { value: 270, label: "-90° (counter-clockwise)" },
];

const RotatePdf = () => {
  const [mode, setMode] = useState<BatchMode>("single");
  const [file, setFile] = useState<File | null>(null);
  const [pageCount, setPageCount] = useState(0);
  const [rotations, setRotations] = useState<number[]>([]);
  const [batchAngle, setBatchAngle] = useState(90);
  const [stage, setStage] = useState<Stage>("upload");
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState<Uint8Array | null>(null);
  const { run } = useToolRun("Rotate PDF");

  const handleFileSelected = async (files: File[]) => {
    const f = files[0];
    if (!f) return;
    setFile(f);
    try {
      const doc = await PDFDocument.load(new Uint8Array(await f.arrayBuffer()));
      const count = doc.getPageCount();
      setPageCount(count);
      setRotations(new Array(count).fill(0));
      setStage("options");
    } catch (err) {
      console.error("Failed to load PDF:", err);
      toast.error("Failed to load this PDF. It may be corrupted or encrypted.");
    }
  };

  const rotateAll = (deg: number) => setRotations((prev) => prev.map((r) => (r + deg) % 360));
  const rotatePage = (index: number) => setRotations((prev) => prev.map((r, i) => (i === index ? (r + 90) % 360 : r)));

  const handleRotate = async () => {
    if (!file) return;
    setStage("processing");
    setProgress(10);
    const output = await run(async () => {
      const out = await applyRotation(new Uint8Array(await file.arrayBuffer()), rotations);
      setProgress(100);
      return out;
    }, { bytesIn: file.size, errorToast: "Failed to rotate PDF pages. Please try another file." });
    if (output) { setResult(output); setStage("done"); } else { setStage("options"); }
  };

  const handleReset = () => {
    setFile(null); setPageCount(0); setRotations([]); setResult(null); setStage("upload");
  };

  return (
    <ToolPageShell title="Rotate PDF" description="Rotate pages to the correct orientation" icon={RotateCw} colorClass="bg-role-document" specs={{ input: "PDF", output: "PDF", batch: "50 files" }}>
      {(stage === "upload" || mode === "batch") && <BatchModeTabs mode={mode} onChange={setMode} />}
      {mode === "batch" ? (
        <div className="space-y-6">
          <div className="rounded-xl border bg-card p-6 space-y-3">
            <p className="text-sm font-medium text-foreground">Rotate every page of every file</p>
            <div className="flex flex-wrap gap-2">
              {BATCH_ANGLES.map((a) => (
                <Button key={a.value} variant={batchAngle === a.value ? "default" : "outline"} size="sm" className="min-h-11 sm:min-h-9" onClick={() => setBatchAngle(a.value)}>
                  {a.label}
                </Button>
              ))}
            </div>
          </div>
          <BatchRunner
            accept=".pdf,application/pdf"
            zipName="rotated-pdfs"
            itemLabel="PDFs"
            label="Drop your PDFs here"
            sublabel="Pick the angle first | every page in every file is rotated"
            process={async (f) => ({ name: `rotated_${f.name}`, data: await applyRotation(new Uint8Array(await f.arrayBuffer()), batchAngle) })}
          />
        </div>
      ) : (
        <>
          {stage === "upload" && <FileUploadZone accept=".pdf" onFilesSelected={handleFileSelected} label="Drop your PDF file here" />}
          {stage === "options" && (
            <div className="space-y-6">
              <div className="rounded-xl border bg-card p-6">
                <p className="text-sm text-muted-foreground mb-4">
                  <strong className="text-foreground">{file?.name}</strong> | {pageCount} pages
                </p>
                <div className="mb-4 flex flex-wrap gap-2">
                  <Button variant="outline" size="sm" onClick={() => rotateAll(90)}>Rotate all +90°</Button>
                  <Button variant="outline" size="sm" onClick={() => rotateAll(180)}>Rotate all 180°</Button>
                  <Button variant="outline" size="sm" onClick={() => rotateAll(270)}>Rotate all -90°</Button>
                </div>
                <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 md:grid-cols-5">
                  {rotations.map((rot, i) => (
                    <button
                      key={i}
                      onClick={() => rotatePage(i)}
                      aria-label={`Rotate page ${i + 1}, currently ${rot} degrees`}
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
        </>
      )}
    </ToolPageShell>
  );
};

export default RotatePdf;
