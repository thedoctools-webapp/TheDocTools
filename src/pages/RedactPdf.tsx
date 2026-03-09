import { useState } from "react";
import { EyeOff, AlertTriangle, Plus, X } from "lucide-react";
import * as pdfjsLib from "pdfjs-dist";
import { PDFDocument, rgb } from "pdf-lib";
import ToolPageLayout from "@/components/ToolPageLayout";
import FileUploadZone from "@/components/FileUploadZone";
import ProcessingView from "@/components/ProcessingView";
import DownloadResult from "@/components/DownloadResult";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";

pdfjsLib.GlobalWorkerOptions.workerSrc = `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js`;

type Stage = "upload" | "options" | "processing" | "done";

const RedactPdf = () => {
  const [file, setFile] = useState<File | null>(null);
  const [stage, setStage] = useState<Stage>("upload");
  const [terms, setTerms] = useState<string[]>([]);
  const [inputValue, setInputValue] = useState("");
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState<Uint8Array | null>(null);
  const [redactCount, setRedactCount] = useState(0);

  const handleFileSelected = (files: File[]) => {
    if (files[0]) { setFile(files[0]); setStage("options"); }
  };

  const addTerm = () => {
    const trimmed = inputValue.trim();
    if (trimmed && !terms.includes(trimmed)) {
      setTerms((prev) => [...prev, trimmed]);
    }
    setInputValue("");
  };

  const removeTerm = (term: string) => setTerms((prev) => prev.filter((t) => t !== term));

  const handleRedact = async () => {
    if (!file) return;
    setStage("processing");
    setProgress(5);

    try {
      const bytes = new Uint8Array(await file.arrayBuffer());

      // Step 1: Use pdf.js to extract text positions per page
      const pdfJs = await pdfjsLib.getDocument({ data: bytes }).promise;
      const totalPages = pdfJs.numPages;
      setProgress(15);

      // Collect redaction rectangles per page (in PDF coordinate space)
      // pdf.js uses a different coord origin (bottom-left), so we need viewport-aware mapping
      const pageRedactions: Array<Array<{ x: number; y: number; w: number; h: number }>> = [];

      for (let pageNum = 1; pageNum <= totalPages; pageNum++) {
        const page = await pdfJs.getPage(pageNum);
        const viewport = page.getViewport({ scale: 1.0 });
        const textContent = await page.getTextContent();
        const rects: Array<{ x: number; y: number; w: number; h: number }> = [];

        if (terms.length > 0) {
          for (const item of textContent.items as any[]) {
            const str: string = item.str || "";
            for (const term of terms) {
              if (str.toLowerCase().includes(term.toLowerCase())) {
                // item.transform = [scaleX, skewX, skewY, scaleY, tx, ty]
                const tx = item.transform[4];
                const ty = item.transform[5];
                const itemWidth = item.width || str.length * 5;
                const itemHeight = item.height || 10;
                // Convert from pdf.js viewport coords to pdf-lib coords (flip Y)
                rects.push({
                  x: tx - 2,
                  y: ty - 2,
                  w: itemWidth + 4,
                  h: itemHeight + 4,
                });
              }
            }
          }
        }

        pageRedactions.push(rects);
        setProgress(15 + Math.round((pageNum / totalPages) * 45));
      }

      setProgress(60);

      // Step 2: Use pdf-lib to draw black rectangles over matched positions
      const doc = await PDFDocument.load(bytes);
      const pages = doc.getPages();
      let totalRedactions = 0;

      pages.forEach((page, i) => {
        const rects = pageRedactions[i] || [];
        totalRedactions += rects.length;
        for (const rect of rects) {
          // Draw solid black fill — permanently covers the text visually
          page.drawRectangle({
            x: rect.x,
            y: rect.y,
            width: rect.w,
            height: rect.h,
            color: rgb(0, 0, 0),
            opacity: 1,
          });
          // Draw a second pass to ensure coverage
          page.drawRectangle({
            x: rect.x,
            y: rect.y,
            width: rect.w,
            height: rect.h,
            color: rgb(0, 0, 0),
            borderColor: rgb(0, 0, 0),
            borderWidth: 1,
          });
        }
      });

      setProgress(90);
      const pdfBytes = await doc.save();
      setResult(pdfBytes);
      setRedactCount(totalRedactions);
      setProgress(100);
      setStage("done");

      if (totalRedactions === 0 && terms.length > 0) {
        toast.warning("No matching text found. The search terms may not appear in this PDF's text layer.");
      }
    } catch (err) {
      console.error("Redact failed:", err);
      toast.error("Failed to process the PDF. Please try another file.");
      setStage("options");
    }
  };

  const handleReset = () => { setFile(null); setResult(null); setTerms([]); setInputValue(""); setStage("upload"); };

  return (
    <ToolPageLayout title="Redact PDF" description="Permanently black out sensitive text in your PDF" icon={EyeOff} colorClass="bg-tool-redact">
      {stage === "upload" && (
        <FileUploadZone accept=".pdf" onFilesSelected={handleFileSelected} label="Drop your PDF file here" sublabel="Add text terms to find and black out" />
      )}
      {stage === "options" && (
        <div className="space-y-6">
          <div className="flex gap-3 rounded-xl border border-amber-500/30 bg-amber-500/10 p-4">
            <AlertTriangle className="h-5 w-5 shrink-0 text-amber-500 mt-0.5" />
            <div className="space-y-1">
              <p className="text-sm font-medium text-foreground">Visual redaction only</p>
              <p className="text-xs text-muted-foreground">
                Black rectangles are drawn over matched text items. This works on PDFs with a text layer (not scanned images). The underlying text bytes remain in the file — use a professional tool for forensic-level redaction.
              </p>
            </div>
          </div>
          <div className="rounded-xl border bg-card p-6 space-y-4">
            <p className="text-sm text-muted-foreground"><strong className="text-foreground">{file?.name}</strong></p>
            <div className="space-y-2">
              <Label>Terms to redact</Label>
              <div className="flex gap-2">
                <Input
                  value={inputValue}
                  onChange={(e) => setInputValue(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && addTerm()}
                  placeholder="Enter text to redact, press Enter"
                />
                <Button variant="outline" size="icon" onClick={addTerm}><Plus className="h-4 w-4" /></Button>
              </div>
              {terms.length > 0 && (
                <div className="flex flex-wrap gap-2 pt-1">
                  {terms.map((term) => (
                    <span key={term} className="flex items-center gap-1 rounded-full bg-destructive/10 px-3 py-1 text-xs font-medium text-destructive">
                      {term}
                      <button onClick={() => removeTerm(term)}><X className="h-3 w-3" /></button>
                    </span>
                  ))}
                </div>
              )}
              {terms.length === 0 && (
                <p className="text-xs text-muted-foreground">Add at least one term to search for and redact.</p>
              )}
            </div>
          </div>
          <div className="flex justify-center">
            <Button onClick={handleRedact} size="lg" disabled={terms.length === 0}>
              Redact {terms.length} term{terms.length !== 1 ? "s" : ""}
            </Button>
          </div>
        </div>
      )}
      {stage === "processing" && <ProcessingView progress={progress} message="Scanning and redacting text..." />}
      {stage === "done" && result && (
        <div className="space-y-4">
          <p className="text-center text-sm text-muted-foreground">
            {redactCount > 0
              ? `${redactCount} text occurrence${redactCount !== 1 ? "s" : ""} redacted across all pages`
              : "Processing complete — no matching occurrences found"}
          </p>
          <DownloadResult fileData={result} fileName={`redacted_${file?.name}`} onReset={handleReset} />
        </div>
      )}
    </ToolPageLayout>
  );
};

export default RedactPdf;
