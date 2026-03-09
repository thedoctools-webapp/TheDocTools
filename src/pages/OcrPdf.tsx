import { useState, useRef } from "react";
import { ScanText } from "lucide-react";
import * as pdfjsLib from "pdfjs-dist";
import { createWorker } from "tesseract.js";
import ToolPageLayout from "@/components/ToolPageLayout";
import FileUploadZone from "@/components/FileUploadZone";
import ProcessingView from "@/components/ProcessingView";
import DownloadResult from "@/components/DownloadResult";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { toast } from "sonner";

pdfjsLib.GlobalWorkerOptions.workerSrc = `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js`;

type Stage = "upload" | "options" | "processing" | "done";

const languages = [
  { value: "eng", label: "English" },
  { value: "fra", label: "French" },
  { value: "deu", label: "German" },
  { value: "spa", label: "Spanish" },
  { value: "ita", label: "Italian" },
  { value: "por", label: "Portuguese" },
  { value: "ara", label: "Arabic" },
  { value: "chi_sim", label: "Chinese (Simplified)" },
  { value: "jpn", label: "Japanese" },
  { value: "kor", label: "Korean" },
];

const OcrPdf = () => {
  const [file, setFile] = useState<File | null>(null);
  const [stage, setStage] = useState<Stage>("upload");
  const [lang, setLang] = useState("eng");
  const [progress, setProgress] = useState(0);
  const [progressMsg, setProgressMsg] = useState("Starting OCR...");
  const [result, setResult] = useState<Uint8Array | null>(null);

  const handleFileSelected = (files: File[]) => {
    if (files[0]) { setFile(files[0]); setStage("options"); }
  };

  const handleOcr = async () => {
    if (!file) return;
    setStage("processing");
    setProgress(0);
    setProgressMsg("Loading PDF...");

    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const pdf = await pdfjsLib.getDocument({ data: bytes }).promise;
      const totalPages = pdf.numPages;

      setProgressMsg("Initializing OCR engine...");
      setProgress(5);

      const worker = await createWorker(lang);
      setProgress(15);

      // Create output PDF with recognized text
      const outDoc = await PDFDocument.create();
      const font = await outDoc.embedFont(StandardFonts.Helvetica);

      for (let i = 1; i <= totalPages; i++) {
        setProgressMsg(`Processing page ${i} of ${totalPages}...`);

        const page = await pdf.getPage(i);
        const scale = 2;
        const viewport = page.getViewport({ scale });
        const canvas = document.createElement("canvas");
        canvas.width = viewport.width;
        canvas.height = viewport.height;
        const ctx = canvas.getContext("2d")!;
        await page.render({ canvasContext: ctx, viewport }).promise;

        // OCR the rendered page
        const { data } = await worker.recognize(canvas);

        // Add a page with the OCR text
        const { width, height } = page.getViewport({ scale: 1 });
        const newPage = outDoc.addPage([width, height]);

        // Write OCR text onto the page
        const lines = data.text.split("\n").filter((l) => l.trim());
        const fontSize = 10;
        const lineHeight = fontSize * 1.4;
        let y = height - 40;

        for (const line of lines) {
          if (y < 40) break;
          newPage.drawText(line.substring(0, 100), {
            x: 40,
            y,
            size: fontSize,
            font,
            color: rgb(0, 0, 0),
          });
          y -= lineHeight;
        }

        setProgress(15 + Math.round((i / totalPages) * 80));
      }

      await worker.terminate();
      setProgressMsg("Saving PDF...");
      setProgress(95);

      const pdfBytes = await outDoc.save();
      setResult(pdfBytes);
      setProgress(100);
      setStage("done");
    } catch (err) {
      console.error("OCR failed:", err);
      toast.error("OCR processing failed. The PDF may be corrupted or encrypted.");
      setStage("options");
    }
  };

  const handleReset = () => {
    setFile(null);
    setResult(null);
    setStage("upload");
    setProgress(0);
  };

  return (
    <ToolPageLayout title="OCR PDF" description="Make scanned PDFs searchable with OCR" icon={ScanText} colorClass="bg-tool-ocr">
      {stage === "upload" && (
        <FileUploadZone accept=".pdf" onFilesSelected={handleFileSelected} label="Drop your scanned PDF here" sublabel="We'll extract text using OCR" />
      )}
      {stage === "options" && (
        <div className="space-y-6">
          <div className="rounded-xl border bg-card p-6 space-y-4">
            <p className="text-sm text-muted-foreground"><strong className="text-foreground">{file?.name}</strong></p>
            <div className="space-y-2">
              <Label>OCR Language</Label>
              <div className="flex flex-wrap gap-2">
                {languages.map((l) => (
                  <Button key={l.value} variant={lang === l.value ? "default" : "outline"} size="sm" onClick={() => setLang(l.value)}>
                    {l.label}
                  </Button>
                ))}
              </div>
            </div>
            <p className="text-xs text-muted-foreground">OCR runs entirely in your browser. Large files may take a few minutes.</p>
          </div>
          <div className="flex justify-center">
            <Button onClick={handleOcr} size="lg">Start OCR</Button>
          </div>
        </div>
      )}
      {stage === "processing" && <ProcessingView progress={progress} message={progressMsg} />}
      {stage === "done" && result && (
        <DownloadResult fileData={result} fileName={`ocr_${file?.name}`} onReset={handleReset} />
      )}
    </ToolPageLayout>
  );
};

export default OcrPdf;
