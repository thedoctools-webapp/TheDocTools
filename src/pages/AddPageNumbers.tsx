import { useState } from "react";
import { Hash } from "lucide-react";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import ToolPageShell from "@/components/ToolPageShell";
import FileUploadZone from "@/components/FileUploadZone";
import ProcessingView from "@/components/ProcessingView";
import DownloadResult from "@/components/DownloadResult";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { useToolRun } from "@/hooks/useToolRun";
import BatchModeTabs, { type BatchMode } from "@/components/tool/BatchModeTabs";
import { BatchRunner } from "@/components/tool/BatchRunner";

type Position = "bottom-center" | "bottom-right" | "bottom-left" | "top-center" | "top-right" | "top-left";
type Stage = "upload" | "options" | "processing" | "done";

const positions: { value: Position; label: string }[] = [
  { value: "bottom-center", label: "Bottom Center" },
  { value: "bottom-left", label: "Bottom Left" },
  { value: "bottom-right", label: "Bottom Right" },
  { value: "top-center", label: "Top Center" },
  { value: "top-left", label: "Top Left" },
  { value: "top-right", label: "Top Right" },
];

const numberPages = async (bytes: Uint8Array, position: Position) => {
  const doc = await PDFDocument.load(bytes);
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const fontSize = 10;
  doc.getPages().forEach((page, i) => {
    const { width, height } = page.getSize();
    const text = `${i + 1}`;
    const tw = font.widthOfTextAtSize(text, fontSize);
    let x: number;
    if (position.includes("center")) x = (width - tw) / 2;
    else if (position.includes("left")) x = 40;
    else x = width - tw - 40;
    const y = position.includes("bottom") ? 30 : height - 30 - fontSize;
    page.drawText(text, { x, y, size: fontSize, font, color: rgb(0.3, 0.3, 0.3) });
  });
  return await doc.save();
};

const AddPageNumbers = () => {
  const { run } = useToolRun("add-page-numbers");
  const [mode, setMode] = useState<BatchMode>("single");
  const [file, setFile] = useState<File | null>(null);
  const [stage, setStage] = useState<Stage>("upload");
  const [position, setPosition] = useState<Position>("bottom-center");
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState<Uint8Array | null>(null);

  const handleFileSelected = (files: File[]) => {
    if (files[0]) { setFile(files[0]); setStage("options"); }
  };

  const handleApply = async () => {
    if (!file) return;
    setStage("processing");
    setProgress(10);
    const out = await run(async () => {
      const r = await numberPages(new Uint8Array(await file.arrayBuffer()), position);
      setProgress(80);
      return r;
    }, { bytesIn: file.size, errorToast: "Failed to add page numbers" });
    if (out) { setResult(out); setStage("done"); } else { setStage("options"); }
  };

  const handleReset = () => { setFile(null); setResult(null); setStage("upload"); };

  const positionPicker = (
    <div className="space-y-2">
      <Label>Position</Label>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {positions.map((p) => (
          <Button key={p.value} variant={position === p.value ? "default" : "outline"} size="sm" className="min-h-11 sm:min-h-9" onClick={() => setPosition(p.value)}>
            {p.label}
          </Button>
        ))}
      </div>
    </div>
  );

  return (
    <ToolPageShell title="Add Page Numbers" description="Number every page of your PDF" icon={Hash} colorClass="bg-role-document" specs={{ input: "PDF", output: "PDF", batch: "50 files" }}>
      {(stage === "upload" || mode === "batch") && <BatchModeTabs mode={mode} onChange={setMode} />}
      {mode === "batch" ? (
        <div className="space-y-6">
          <div className="rounded-xl border bg-card p-6">{positionPicker}</div>
          <BatchRunner
            accept=".pdf,application/pdf"
            zipName="numbered-pdfs"
            itemLabel="PDFs"
            label="Drop your PDFs here"
            sublabel="Pick a position first | every file gets the same numbering"
            process={async (f) => ({ name: `numbered_${f.name}`, data: await numberPages(new Uint8Array(await f.arrayBuffer()), position) })}
          />
        </div>
      ) : (
        <>
          {stage === "upload" && <FileUploadZone accept=".pdf" onFilesSelected={handleFileSelected} label="Drop your PDF file here" />}
          {stage === "options" && (
            <div className="space-y-6">
              <div className="rounded-xl border bg-card p-6 space-y-4">
                <p className="text-sm text-muted-foreground"><strong className="text-foreground">{file?.name}</strong></p>
                {positionPicker}
              </div>
              <div className="flex justify-center">
                <Button onClick={handleApply} size="lg">Add Page Numbers</Button>
              </div>
            </div>
          )}
          {stage === "processing" && <ProcessingView progress={progress} message="Adding page numbers..." />}
          {stage === "done" && result && <DownloadResult fileData={result} fileName={`numbered_${file?.name}`} onReset={handleReset} />}
        </>
      )}
    </ToolPageShell>
  );
};

export default AddPageNumbers;
