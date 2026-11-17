import { useState } from "react";
import { Files } from "lucide-react";
import { loadPdfJs } from "@/tools/shared/pdfText";
import JSZip from "jszip";
import { saveAs } from "file-saver";
import ToolPageLayout from "@/components/ToolPageLayout";
import FileUploadZone from "@/components/FileUploadZone";
import ProcessingView from "@/components/ProcessingView";
import HowToUseSection from "@/components/HowToUseSection";
import FAQSection from "@/components/FAQSection";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { useToolRun } from "@/hooks/useToolRun";
import { useDuplicateDetector } from "@/hooks/useDuplicateDetector";
import DuplicateFilesBanner from "@/components/DuplicateFilesBanner";
import DownloadResultFile from "@/components/DownloadResultFile";
type Stage = "upload" | "options" | "processing" | "done";

const BatchPdfConverter = () => {
  const { run } = useToolRun("batch-pdf-converter");
  const [files, setFiles] = useState<File[]>([]);
  const [stage, setStage] = useState<Stage>("upload");
  const [progress, setProgress] = useState(0);
  const [resultBlob, setResultBlob] = useState<Blob | null>(null);
  const [format, setFormat] = useState("jpg");
  const { duplicates, check } = useDuplicateDetector();

  const handleProcess = async () => {
    if (files.length === 0) return;
    setStage("processing"); setProgress(5);
    const totalBytes = files.reduce((s, f) => s + f.size, 0);
    const out = await run(async () => {
      const zip = new JSZip();
      const totalFiles = files.length;

      for (let fi = 0; fi < totalFiles; fi++) {
        const bytes = new Uint8Array(await files[fi].arrayBuffer());
        const pdfjsLib = await loadPdfJs();
        const pdfJs = await pdfjsLib.getDocument({ data: bytes }).promise;
        const baseName = files[fi].name.replace(/\.pdf$/i, "");

        for (let p = 1; p <= pdfJs.numPages; p++) {
          const page = await pdfJs.getPage(p);
          const viewport = page.getViewport({ scale: 2 });
          const canvas = document.createElement("canvas");
          canvas.width = viewport.width;
          canvas.height = viewport.height;
          const ctx = canvas.getContext("2d")!;
          ctx.fillStyle = "#ffffff";
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          await page.render({ canvasContext: ctx, viewport }).promise;

          const mimeType = format === "png" ? "image/png" : "image/jpeg";
          const ext = format === "png" ? "png" : "jpg";
          const blob: Blob = await new Promise(r => canvas.toBlob(b => r(b!), mimeType, 0.9));
          zip.file(`${baseName}_page_${p}.${ext}`, await blob.arrayBuffer());
        }
        setProgress(5 + Math.round(((fi + 1) / totalFiles) * 90));
      }

      const zipBlob = await zip.generateAsync({ type: "blob" });
      setProgress(100);
      return zipBlob;
    }, { bytesIn: totalBytes, errorToast: "Conversion failed" });

    if (out) { setResultBlob(out); setStage("done"); } else { setStage("options"); }
  };

  const handleReset = () => { setFiles([]); setResultBlob(null); setStage("upload"); setProgress(0); };

  return (
    <ToolPageLayout title="Batch PDF Converter" description="Convert multiple PDFs to images at once" icon={Files} colorClass="bg-role-document">
      {stage === "upload" && <FileUploadZone accept=".pdf" multiple maxFiles={50} onFilesSelected={f => { setFiles(f); setStage("options"); check(f); }} label="Drop multiple PDFs here" />}
      {stage === "options" && (
        <div className="space-y-6">
          <DuplicateFilesBanner duplicates={duplicates} />
          <div className="rounded-xl border bg-card p-6 space-y-4">
            <p className="text-sm text-muted-foreground"><strong className="text-foreground">{files.length} files</strong> selected</p>
            <div className="space-y-2">
              <Label>Output format</Label>
              <Select value={format} onValueChange={setFormat}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="jpg">JPG</SelectItem>
                  <SelectItem value="png">PNG</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="flex justify-center"><Button onClick={handleProcess} size="lg">Convert All</Button></div>
        </div>
      )}
      {stage === "processing" && <ProcessingView progress={progress} message="Converting PDFs to images..." />}
      {stage === "done" && resultBlob && <DownloadResultFile blob={resultBlob} fileName="batch_converted.zip" onReset={handleReset} />}
      <HowToUseSection steps={["Upload multiple PDF files", "Choose output image format", "Click Convert All", "Download the ZIP with all images"]} />
      <FAQSection />
    </ToolPageLayout>
  );
};

export default BatchPdfConverter;
