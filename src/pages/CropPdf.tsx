import { useState } from "react";
import { Crop } from "lucide-react";
import { PDFDocument } from "pdf-lib";
import ToolPageLayout from "@/components/ToolPageLayout";
import FileUploadZone from "@/components/FileUploadZone";
import ProcessingView from "@/components/ProcessingView";
import DownloadResult from "@/components/DownloadResult";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToolRun } from "@/hooks/useToolRun";

type Stage = "upload" | "options" | "processing" | "done";

const CropPdf = () => {
  const { run } = useToolRun("crop-pdf");
  const [file, setFile] = useState<File | null>(null);
  const [stage, setStage] = useState<Stage>("upload");
  const [margins, setMargins] = useState({ top: 20, right: 20, bottom: 20, left: 20 });
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState<Uint8Array | null>(null);

  const handleFileSelected = (files: File[]) => {
    if (files[0]) { setFile(files[0]); setStage("options"); }
  };

  const handleCrop = async () => {
    if (!file) return;
    setStage("processing");
    setProgress(10);
    const out = await run(async () => {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const doc = await PDFDocument.load(bytes);
      const pages = doc.getPages();
      pages.forEach((page) => {
        const { width, height } = page.getSize();
        page.setCropBox(
          margins.left,
          margins.bottom,
          width - margins.left - margins.right,
          height - margins.top - margins.bottom
        );
      });
      setProgress(80);
      return await doc.save();
    }, { bytesIn: file.size, errorToast: "Failed to crop this PDF" });

    if (out) {
      setResult(out);
      setStage("done");
    } else {
      setStage("options");
    }
  };

  const handleReset = () => { setFile(null); setResult(null); setStage("upload"); };

  const updateMargin = (key: keyof typeof margins, value: string) => {
    setMargins((prev) => ({ ...prev, [key]: Number(value) || 0 }));
  };

  return (
    <ToolPageLayout title="Crop PDF" description="Trim margins from your PDF pages" icon={Crop} colorClass="bg-tool-crop">
      {stage === "upload" && <FileUploadZone accept=".pdf" onFilesSelected={handleFileSelected} label="Drop your PDF file here" />}
      {stage === "options" && (
        <div className="space-y-6">
          <div className="rounded-xl border bg-card p-6 space-y-4">
            <p className="text-sm text-muted-foreground"><strong className="text-foreground">{file?.name}</strong></p>
            <Label className="text-base font-semibold">Crop margins (points)</Label>
            <div className="grid grid-cols-2 gap-4">
              {(["top", "right", "bottom", "left"] as const).map((side) => (
                <div key={side} className="space-y-1">
                  <Label className="capitalize">{side}</Label>
                  <Input type="number" min={0} value={margins[side]} onChange={(e) => updateMargin(side, e.target.value)} />
                </div>
              ))}
            </div>
          </div>
          <div className="flex justify-center">
            <Button onClick={handleCrop} size="lg">Crop PDF</Button>
          </div>
        </div>
      )}
      {stage === "processing" && <ProcessingView progress={progress} message="Cropping pages..." />}
      {stage === "done" && result && <DownloadResult fileData={result} fileName={`cropped_${file?.name}`} onReset={handleReset} />}
    </ToolPageLayout>
  );
};

export default CropPdf;
