import { useState } from "react";
import { GitCompare, ChevronLeft, ChevronRight } from "lucide-react";
import * as pdfjsLib from "pdfjs-dist";
import ToolPageLayout from "@/components/ToolPageLayout";
import FileUploadZone from "@/components/FileUploadZone";
import { Button } from "@/components/ui/button";
import ProcessingView from "@/components/ProcessingView";
import { toast } from "sonner";
import { useToolRun } from "@/hooks/useToolRun";

pdfjsLib.GlobalWorkerOptions.workerSrc = `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js`;

type Stage = "upload1" | "upload2" | "processing" | "compare";

const ComparePdf = () => {
  const { run } = useToolRun("compare-pdf");
  const [file1, setFile1] = useState<File | null>(null);
  const [file2, setFile2] = useState<File | null>(null);
  const [stage, setStage] = useState<Stage>("upload1");
  const [progress, setProgress] = useState(0);
  const [images1, setImages1] = useState<string[]>([]);
  const [images2, setImages2] = useState<string[]>([]);
  const [currentPage, setCurrentPage] = useState(0);

  const renderPdf = async (file: File): Promise<string[]> => {
    const bytes = new Uint8Array(await file.arrayBuffer());
    const pdf = await pdfjsLib.getDocument({ data: bytes }).promise;
    const results: string[] = [];

    for (let i = 1; i <= pdf.numPages; i++) {
      const page = await pdf.getPage(i);
      const scale = 1.5;
      const viewport = page.getViewport({ scale });
      const canvas = document.createElement("canvas");
      canvas.width = viewport.width;
      canvas.height = viewport.height;
      const ctx = canvas.getContext("2d")!;
      await page.render({ canvasContext: ctx, viewport }).promise;
      results.push(canvas.toDataURL("image/jpeg", 0.85));
    }
    return results;
  };

  const handleFile1 = (files: File[]) => {
    if (files[0]) {
      setFile1(files[0]);
      setStage("upload2");
    }
  };

  const handleFile2 = async (files: File[]) => {
    if (!files[0] || !file1) return;
    setFile2(files[0]);
    setStage("processing");
    setProgress(10);

    const out = await run(async () => {
      const imgs1 = await renderPdf(file1);
      setProgress(50);
      const imgs2 = await renderPdf(files[0]);
      setProgress(90);
      return { imgs1, imgs2 };
    }, { bytesIn: file1.size + files[0].size, errorToast: "Failed to compare PDFs. One or both files may be corrupted or encrypted." });

    if (out) {
      setImages1(out.imgs1);
      setImages2(out.imgs2);
      setCurrentPage(0);
      setProgress(100);
      setStage("compare");
    } else {
      setStage("upload1");
    }
  };

  const maxPages = Math.max(images1.length, images2.length);

  const handleReset = () => {
    setFile1(null); setFile2(null); setImages1([]); setImages2([]);
    setCurrentPage(0); setStage("upload1");
  };

  return (
    <ToolPageLayout title="Compare PDF" description="Compare two PDFs side by side" icon={GitCompare} colorClass="bg-tool-compare">
      {stage === "upload1" && (
        <div className="space-y-4">
          <p className="text-sm text-muted-foreground text-center">Upload the first PDF</p>
          <FileUploadZone accept=".pdf" onFilesSelected={handleFile1} label="Drop first PDF here" />
        </div>
      )}
      {stage === "upload2" && (
        <div className="space-y-4">
          <p className="text-sm text-muted-foreground text-center">
            First: <strong className="text-foreground">{file1?.name}</strong> ✓ | Now upload the second PDF
          </p>
          <FileUploadZone accept=".pdf" onFilesSelected={handleFile2} label="Drop second PDF here" />
        </div>
      )}
      {stage === "processing" && <ProcessingView progress={progress} message="Rendering pages for comparison..." />}
      {stage === "compare" && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <p className="text-sm text-muted-foreground">Page {currentPage + 1} of {maxPages}</p>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" onClick={() => setCurrentPage((p) => Math.max(0, p - 1))} disabled={currentPage === 0}>
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <Button variant="outline" size="sm" onClick={() => setCurrentPage((p) => Math.min(maxPages - 1, p + 1))} disabled={currentPage >= maxPages - 1}>
                <ChevronRight className="h-4 w-4" />
              </Button>
              <Button variant="outline" size="sm" onClick={handleReset}>Compare others</Button>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <p className="text-xs font-medium text-muted-foreground truncate">{file1?.name}</p>
              <div className="rounded-lg border overflow-hidden bg-muted">
                {images1[currentPage] ? (
                  <img src={images1[currentPage]} alt={`File 1 - Page ${currentPage + 1}`} className="w-full" />
                ) : (
                  <div className="flex items-center justify-center h-48 text-muted-foreground text-sm">No page</div>
                )}
              </div>
            </div>
            <div className="space-y-2">
              <p className="text-xs font-medium text-muted-foreground truncate">{file2?.name}</p>
              <div className="rounded-lg border overflow-hidden bg-muted">
                {images2[currentPage] ? (
                  <img src={images2[currentPage]} alt={`File 2 - Page ${currentPage + 1}`} className="w-full" />
                ) : (
                  <div className="flex items-center justify-center h-48 text-muted-foreground text-sm">No page</div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </ToolPageLayout>
  );
};

export default ComparePdf;
