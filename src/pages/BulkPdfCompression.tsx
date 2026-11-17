import { useState } from "react";
import { Minimize2 } from "lucide-react";
import { loadPdfJs } from "@/tools/shared/pdfText";
import JSZip from "jszip";
import ToolPageLayout from "@/components/ToolPageLayout";
import FileUploadZone from "@/components/FileUploadZone";
import ProcessingView from "@/components/ProcessingView";
import HowToUseSection from "@/components/HowToUseSection";
import FAQSection from "@/components/FAQSection";
import DownloadResultFile from "@/components/DownloadResultFile";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { useToolRun } from "@/hooks/useToolRun";
import { useHeavyTaskWorker } from "@/hooks/useHeavyTaskWorker";
import { useDuplicateDetector } from "@/hooks/useDuplicateDetector";
import DuplicateFilesBanner from "@/components/DuplicateFilesBanner";
import type { ImagePage } from "@/workers/heavyTask.worker";
type Stage = "upload" | "options" | "processing" | "done";

const BulkPdfCompression = () => {
  const { run } = useToolRun("bulk-pdf-compression");
  const { run: runWorker } = useHeavyTaskWorker();
  const [files, setFiles] = useState<File[]>([]);
  const [stage, setStage] = useState<Stage>("upload");
  const [quality, setQuality] = useState(50);
  const [progress, setProgress] = useState(0);
  const [resultBlob, setResultBlob] = useState<Blob | null>(null);
  const { duplicates, check } = useDuplicateDetector();

  const handleProcess = async () => {
    if (files.length === 0) return;
    setStage("processing"); setProgress(5);
    const totalBytes = files.reduce((s, f) => s + f.size, 0);
    const out = await run(async () => {
      const zip = new JSZip();
      const jpegQuality = 0.3 + (quality / 90) * 0.62;
      const renderScale = 0.8 + (quality / 90) * 0.7;

      for (let fi = 0; fi < files.length; fi++) {
        const bytes = new Uint8Array(await files[fi].arrayBuffer());
        const pdfjsLib = await loadPdfJs();
        const pdfJs = await pdfjsLib.getDocument({ data: bytes }).promise;
        const pages: ImagePage[] = [];

        for (let p = 1; p <= pdfJs.numPages; p++) {
          const page = await pdfJs.getPage(p);
          const viewport = page.getViewport({ scale: renderScale });
          const canvas = document.createElement("canvas");
          canvas.width = viewport.width;
          canvas.height = viewport.height;
          const ctx = canvas.getContext("2d")!;
          ctx.fillStyle = "#ffffff";
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          await page.render({ canvasContext: ctx, viewport }).promise;
          const blob: Blob = await new Promise(r => canvas.toBlob(b => r(b!), "image/jpeg", jpegQuality));
          const origVP = page.getViewport({ scale: 1 });
          pages.push({
            jpegBytes: new Uint8Array(await blob.arrayBuffer()),
            width: origVP.width,
            height: origVP.height,
          });
        }

        const pdfBytes = await runWorker<Uint8Array>({
          op: "pdfAssembleFromJpegs",
          payload: pages,
          options: { useObjectStreams: true },
        });
        zip.file(`compressed_${files[fi].name}`, pdfBytes);
        setProgress(5 + Math.round(((fi + 1) / files.length) * 90));
      }

      const zipBlob = await zip.generateAsync({ type: "blob" });
      setProgress(100);
      return zipBlob;
    }, { bytesIn: totalBytes, errorToast: "Compression failed" });

    if (out) { setResultBlob(out); setStage("done"); } else { setStage("options"); }
  };

  const handleReset = () => { setFiles([]); setResultBlob(null); setStage("upload"); setProgress(0); };

  return (
    <ToolPageLayout title="Bulk PDF Compression" description="Compress multiple PDFs at once and download as ZIP" icon={Minimize2} colorClass="bg-role-document">
      {stage === "upload" && <FileUploadZone accept=".pdf" multiple maxFiles={50} onFilesSelected={f => { setFiles(f); setStage("options"); check(f); }} label="Drop multiple PDFs here" />}
      {stage === "options" && (
        <div className="space-y-6">
          <DuplicateFilesBanner duplicates={duplicates} />
          <div className="rounded-xl border bg-card p-6 space-y-4">
            <p className="text-sm text-muted-foreground"><strong className="text-foreground">{files.length} files</strong> selected</p>
            <div className="space-y-2">
              <span className="text-sm font-medium text-foreground">Quality</span>
              <Slider value={[quality]} onValueChange={v => setQuality(v[0])} min={10} max={90} step={10} />
              <div className="flex justify-between text-xs text-muted-foreground"><span>Smaller file</span><span>Better quality</span></div>
            </div>
          </div>
          <div className="flex justify-center"><Button onClick={handleProcess} size="lg">Compress All</Button></div>
        </div>
      )}
      {stage === "processing" && <ProcessingView progress={progress} message="Compressing PDFs..." />}
      {stage === "done" && resultBlob && <DownloadResultFile blob={resultBlob} fileName="compressed_pdfs.zip" onReset={handleReset} />}
      <HowToUseSection steps={["Upload multiple PDF files", "Adjust compression quality", "Click Compress All", "Download the ZIP with compressed PDFs"]} />
      <FAQSection />
    </ToolPageLayout>
  );
};

export default BulkPdfCompression;
