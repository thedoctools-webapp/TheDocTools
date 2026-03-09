import { useState } from "react";
import { Scissors } from "lucide-react";
import { PDFDocument } from "pdf-lib";
import ToolPageLayout from "@/components/ToolPageLayout";
import FileUploadZone from "@/components/FileUploadZone";
import ProcessingView from "@/components/ProcessingView";
import DownloadZipResult from "@/components/DownloadZipResult";
import DownloadResult from "@/components/DownloadResult";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";

type SplitMode = "all" | "range" | "every";
type Stage = "upload" | "options" | "processing" | "done";

const SplitPdf = () => {
  const [file, setFile] = useState<File | null>(null);
  const [pageCount, setPageCount] = useState(0);
  const [stage, setStage] = useState<Stage>("upload");
  const [splitMode, setSplitMode] = useState<SplitMode>("all");
  const [rangeInput, setRangeInput] = useState("");
  const [everyN, setEveryN] = useState(1);
  const [progress, setProgress] = useState(0);
  const [resultFiles, setResultFiles] = useState<{ name: string; data: Uint8Array }[]>([]);

  const handleFileSelected = async (files: File[]) => {
    const f = files[0];
    if (!f) return;
    setFile(f);
    try {
      const bytes = new Uint8Array(await f.arrayBuffer());
      const doc = await PDFDocument.load(bytes);
      setPageCount(doc.getPageCount());
      setStage("options");
    } catch (err) {
      console.error("Failed to load PDF:", err);
      toast.error("Failed to load this PDF. It may be corrupted or encrypted.");
    }
  };

  const parseRanges = (input: string, max: number): number[][] => {
    return input.split(",").map((part) => {
      const trimmed = part.trim();
      if (trimmed.includes("-")) {
        const [start, end] = trimmed.split("-").map(Number);
        return Array.from({ length: Math.min(end, max) - Math.max(start, 1) + 1 }, (_, i) => Math.max(start, 1) - 1 + i);
      }
      const num = Number(trimmed);
      return num >= 1 && num <= max ? [num - 1] : [];
    });
  };

  const handleSplit = async () => {
    if (!file) return;
    setStage("processing");
    setProgress(0);

    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const srcDoc = await PDFDocument.load(bytes);
      const total = srcDoc.getPageCount();
      const results: { name: string; data: Uint8Array }[] = [];

      if (splitMode === "all") {
        for (let i = 0; i < total; i++) {
          const newDoc = await PDFDocument.create();
          const [page] = await newDoc.copyPages(srcDoc, [i]);
          newDoc.addPage(page);
          results.push({ name: `page_${i + 1}.pdf`, data: await newDoc.save() });
          setProgress(Math.round(((i + 1) / total) * 100));
        }
      } else if (splitMode === "range") {
        const groups = parseRanges(rangeInput, total);
        for (let g = 0; g < groups.length; g++) {
          const indices = groups[g];
          if (indices.length === 0) continue;
          const newDoc = await PDFDocument.create();
          const pages = await newDoc.copyPages(srcDoc, indices);
          pages.forEach((p) => newDoc.addPage(p));
          results.push({ name: `split_${g + 1}.pdf`, data: await newDoc.save() });
          setProgress(Math.round(((g + 1) / groups.length) * 100));
        }
      } else if (splitMode === "every") {
        const chunks = Math.ceil(total / everyN);
        for (let c = 0; c < chunks; c++) {
          const start = c * everyN;
          const end = Math.min(start + everyN, total);
          const indices = Array.from({ length: end - start }, (_, i) => start + i);
          const newDoc = await PDFDocument.create();
          const pages = await newDoc.copyPages(srcDoc, indices);
          pages.forEach((p) => newDoc.addPage(p));
          results.push({ name: `part_${c + 1}.pdf`, data: await newDoc.save() });
          setProgress(Math.round(((c + 1) / chunks) * 100));
        }
      }

      setResultFiles(results);
      setStage("done");
    } catch (err) {
      console.error("Split failed:", err);
      toast.error("Failed to split this PDF. Please try different settings.");
      setStage("options");
    }
  };

  const handleReset = () => {
    setFile(null);
    setPageCount(0);
    setStage("upload");
    setResultFiles([]);
    setProgress(0);
    setRangeInput("");
    setSplitMode("all");
  };

  return (
    <ToolPageLayout
      title="Split PDF"
      description="Separate a PDF into individual pages"
      icon={Scissors}
      colorClass="bg-tool-split"
    >
      {stage === "upload" && (
        <FileUploadZone
          accept=".pdf"
          onFilesSelected={handleFileSelected}
          label="Drop your PDF file here"
          sublabel="Upload a PDF to split into pages"
        />
      )}
      {stage === "options" && (
        <div className="space-y-6">
          <div className="rounded-xl border bg-card p-6">
            <p className="text-sm text-muted-foreground mb-4">
              <strong className="text-foreground">{file?.name}</strong> — {pageCount} pages
            </p>
            <div className="space-y-4">
              <Label className="text-base font-semibold">Split mode</Label>
              <div className="flex flex-wrap gap-2">
                {(["all", "range", "every"] as SplitMode[]).map((mode) => (
                  <Button
                    key={mode}
                    variant={splitMode === mode ? "default" : "outline"}
                    size="sm"
                    onClick={() => setSplitMode(mode)}
                  >
                    {mode === "all" && "Every page"}
                    {mode === "range" && "Custom ranges"}
                    {mode === "every" && "Every N pages"}
                  </Button>
                ))}
              </div>
              {splitMode === "range" && (
                <div>
                  <Label>Page ranges (e.g. 1-3, 4, 5-7)</Label>
                  <Input
                    value={rangeInput}
                    onChange={(e) => setRangeInput(e.target.value)}
                    placeholder="1-3, 4, 5-7"
                    className="mt-1"
                  />
                </div>
              )}
              {splitMode === "every" && (
                <div>
                  <Label>Pages per file</Label>
                  <Input
                    type="number"
                    min={1}
                    max={pageCount}
                    value={everyN}
                    onChange={(e) => setEveryN(Number(e.target.value))}
                    className="mt-1 w-24"
                  />
                </div>
              )}
            </div>
          </div>
          <div className="flex justify-center">
            <Button onClick={handleSplit} size="lg">Split PDF</Button>
          </div>
        </div>
      )}
      {stage === "processing" && <ProcessingView progress={progress} message="Splitting your PDF..." />}
      {stage === "done" && resultFiles.length === 1 && (
        <DownloadResult fileData={resultFiles[0].data} fileName={resultFiles[0].name} onReset={handleReset} />
      )}
      {stage === "done" && resultFiles.length > 1 && (
        <DownloadZipResult files={resultFiles} onReset={handleReset} />
      )}
    </ToolPageLayout>
  );
};

export default SplitPdf;
