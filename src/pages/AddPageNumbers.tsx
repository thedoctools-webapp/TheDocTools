import { useState } from "react";
import { Hash } from "lucide-react";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import ToolPageLayout from "@/components/ToolPageLayout";
import FileUploadZone from "@/components/FileUploadZone";
import ProcessingView from "@/components/ProcessingView";
import DownloadResult from "@/components/DownloadResult";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { useToolRun } from "@/hooks/useToolRun";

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

const AddPageNumbers = () => {
  const { run } = useToolRun("add-page-numbers");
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
      const bytes = new Uint8Array(await file.arrayBuffer());
      const doc = await PDFDocument.load(bytes);
      const font = await doc.embedFont(StandardFonts.Helvetica);
      const pages = doc.getPages();
      const fontSize = 10;
      pages.forEach((page, i) => {
        const { width, height } = page.getSize();
        const text = `${i + 1}`;
        const tw = font.widthOfTextAtSize(text, fontSize);
        let x = 0, y = 0;
        if (position.includes("center")) x = (width - tw) / 2;
        else if (position.includes("left")) x = 40;
        else x = width - tw - 40;
        if (position.includes("bottom")) y = 30;
        else y = height - 30 - fontSize;
        page.drawText(text, { x, y, size: fontSize, font, color: rgb(0.3, 0.3, 0.3) });
      });
      setProgress(80);
      return await doc.save();
    }, { bytesIn: file.size, errorToast: "Failed to add page numbers" });
    if (out) { setResult(out); setStage("done"); } else { setStage("options"); }
  };

  const handleReset = () => { setFile(null); setResult(null); setStage("upload"); };

  return (
    <ToolPageLayout title="Add Page Numbers" description="Number every page of your PDF" icon={Hash} colorClass="bg-tool-page-numbers">
      {stage === "upload" && <FileUploadZone accept=".pdf" onFilesSelected={handleFileSelected} label="Drop your PDF file here" />}
      {stage === "options" && (
        <div className="space-y-6">
          <div className="rounded-xl border bg-card p-6 space-y-4">
            <p className="text-sm text-muted-foreground"><strong className="text-foreground">{file?.name}</strong></p>
            <div className="space-y-2">
              <Label>Position</Label>
              <div className="grid grid-cols-3 gap-2">
                {positions.map((p) => (
                  <Button key={p.value} variant={position === p.value ? "default" : "outline"} size="sm" onClick={() => setPosition(p.value)}>
                    {p.label}
                  </Button>
                ))}
              </div>
            </div>
          </div>
          <div className="flex justify-center">
            <Button onClick={handleApply} size="lg">Add Page Numbers</Button>
          </div>
        </div>
      )}
      {stage === "processing" && <ProcessingView progress={progress} message="Adding page numbers..." />}
      {stage === "done" && result && <DownloadResult fileData={result} fileName={`numbered_${file?.name}`} onReset={handleReset} />}
    </ToolPageLayout>
  );
};

export default AddPageNumbers;
