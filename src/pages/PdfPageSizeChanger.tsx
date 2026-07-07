import { useState } from "react";
import { Maximize2 } from "lucide-react";
import { PDFDocument } from "pdf-lib";
import ToolPageLayout from "@/components/ToolPageLayout";
import FileUploadZone from "@/components/FileUploadZone";
import ProcessingView from "@/components/ProcessingView";
import DownloadResult from "@/components/DownloadResult";
import RelatedToolsGrid from "@/components/RelatedToolsGrid";
import FAQSection from "@/components/FAQSection";
import HowToUseSection from "@/components/HowToUseSection";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { useToolRun } from "@/hooks/useToolRun";

const PAGE_SIZES: Record<string, [number, number]> = {
  A4: [595.28, 841.89],
  Letter: [612, 792],
  Legal: [612, 1008],
  A3: [841.89, 1190.55],
  A5: [419.53, 595.28],
  Tabloid: [792, 1224],
};

type Stage = "upload" | "options" | "processing" | "done";

const PdfPageSizeChanger = () => {
  const { run } = useToolRun("pdf-page-size-changer");
  const [file, setFile] = useState<File | null>(null);
  const [stage, setStage] = useState<Stage>("upload");
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState<Uint8Array | null>(null);
  const [pageSize, setPageSize] = useState("A4");

  const handleFileSelected = (files: File[]) => {
    setFile(files[0]);
    setStage("options");
  };

  const handleProcess = async () => {
    if (!file) return;
    setStage("processing");
    setProgress(10);
    const out = await run(async () => {
      const bytes = new Uint8Array(await file.arrayBuffer());
      setProgress(30);
      const srcDoc = await PDFDocument.load(bytes, { ignoreEncryption: true });
      const [targetW, targetH] = PAGE_SIZES[pageSize];
      setProgress(50);
      const pages = srcDoc.getPages();
      for (const page of pages) {
        page.setSize(targetW, targetH);
        page.setMediaBox(0, 0, targetW, targetH);
      }
      setProgress(80);
      const pdfBytes = await srcDoc.save();
      setProgress(100);
      return pdfBytes;
    }, { bytesIn: file.size, errorToast: "Failed to resize PDF pages." });
    if (out) { setResult(out); setStage("done"); } else { setStage("upload"); }
  };

  const handleReset = () => { setFile(null); setResult(null); setStage("upload"); };

  return (
    <ToolPageLayout title="PDF Page Size Changer" description="Resize PDF pages to any standard format" icon={Maximize2} colorClass="bg-tool-page-size">
      {stage === "upload" && <FileUploadZone accept=".pdf" onFilesSelected={handleFileSelected} label="Drop your PDF file here" />}
      {stage === "options" && (
        <div className="space-y-6 py-6">
          <div className="space-y-2">
            <label className="text-sm font-medium text-foreground">Target Page Size</label>
            <Select value={pageSize} onValueChange={setPageSize}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {Object.keys(PAGE_SIZES).map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <Button onClick={handleProcess} size="lg" className="w-full">Resize Pages</Button>
        </div>
      )}
      {stage === "processing" && <ProcessingView progress={progress} message="Resizing PDF pages..." />}
      {stage === "done" && result && <DownloadResult fileData={result} fileName={`resized_${file?.name}`} onReset={handleReset} />}
      <HowToUseSection steps={["Upload your PDF file", "Select the target page size", "Click Resize Pages", "Download the resized PDF"]} />
      <FAQSection toolName="PDF Page Size Changer" />
      <RelatedToolsGrid currentToolHref="/pdf-page-size-changer" />
    </ToolPageLayout>
  );
};

export default PdfPageSizeChanger;
