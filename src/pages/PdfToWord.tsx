import { useState } from "react";
import { FileOutput } from "lucide-react";
import * as pdfjsLib from "pdfjs-dist";
import ToolPageLayout from "@/components/ToolPageLayout";
import FileUploadZone from "@/components/FileUploadZone";
import ProcessingView from "@/components/ProcessingView";
import { Button } from "@/components/ui/button";
import { saveAs } from "file-saver";
import { Download, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import { useToolRun } from "@/hooks/useToolRun";

pdfjsLib.GlobalWorkerOptions.workerSrc = `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js`;

type Stage = "upload" | "processing" | "done";

const PdfToWord = () => {
  const { run } = useToolRun("pdf-to-word");
  const [file, setFile] = useState<File | null>(null);
  const [stage, setStage] = useState<Stage>("upload");
  const [progress, setProgress] = useState(0);
  const [extractedText, setExtractedText] = useState("");

  const handleFileSelected = async (files: File[]) => {
    const f = files[0];
    if (!f) return;
    setFile(f);
    setStage("processing");
    setProgress(10);

    const out = await run(async () => {
      const bytes = new Uint8Array(await f.arrayBuffer());
      const pdf = await pdfjsLib.getDocument({ data: bytes }).promise;
      let fullText = "";

      for (let i = 1; i <= pdf.numPages; i++) {
        const page = await pdf.getPage(i);
        const content = await page.getTextContent();
        const pageText = content.items.map((item: any) => item.str).join(" ");
        fullText += `--- Page ${i} ---\n\n${pageText}\n\n`;
        setProgress(10 + Math.round((i / pdf.numPages) * 85));
      }
      setProgress(100);
      return fullText;
    }, { bytesIn: f.size, errorToast: "Failed to convert this PDF. It may be corrupted or encrypted." });

    if (out !== undefined) {
      setExtractedText(out);
      setStage("done");
    } else {
      setStage("upload");
    }
  };

  const downloadAsDoc = () => {
    // Create a basic HTML document that Word can open
    const htmlContent = `
      <html xmlns:o='urn:schemas-microsoft-com:office:office' xmlns:w='urn:schemas-microsoft-com:office:word'>
      <head><meta charset="utf-8"><title>${file?.name || "document"}</title></head>
      <body style="font-family: Arial, sans-serif; font-size: 12pt; line-height: 1.6;">
      ${extractedText.split("\n").map((line) => `<p>${line || "&nbsp;"}</p>`).join("")}
      </body></html>
    `;
    const blob = new Blob([htmlContent], { type: "application/msword" });
    saveAs(blob, `${file?.name?.replace(".pdf", "") || "document"}.doc`);
  };

  const downloadAsTxt = () => {
    const blob = new Blob([extractedText], { type: "text/plain" });
    saveAs(blob, `${file?.name?.replace(".pdf", "") || "document"}.txt`);
  };

  const handleReset = () => {
    setFile(null); setExtractedText(""); setStage("upload"); setProgress(0);
  };

  return (
    <ToolPageLayout title="PDF to Word" description="Convert PDF files to editable documents" icon={FileOutput} colorClass="bg-tool-pdf-word">
      {stage === "upload" && (
        <FileUploadZone accept=".pdf" onFilesSelected={handleFileSelected} label="Drop your PDF file here" sublabel="We'll extract text into an editable document" />
      )}
      {stage === "processing" && <ProcessingView progress={progress} message="Extracting text from PDF..." />}
      {stage === "done" && (
        <div className="space-y-6">
          <div className="rounded-xl border bg-card p-6">
            <p className="text-sm text-muted-foreground mb-3">
              <strong className="text-foreground">{file?.name}</strong> | Text extracted successfully
            </p>
            <div className="max-h-64 overflow-y-auto rounded-lg border bg-muted/50 p-4 text-sm text-foreground whitespace-pre-wrap">
              {extractedText.substring(0, 2000)}{extractedText.length > 2000 ? "..." : ""}
            </div>
          </div>
          <div className="flex justify-center gap-3">
            <Button onClick={downloadAsDoc} size="lg" className="gap-2">
              <Download className="h-4 w-4" /> Download .DOC
            </Button>
            <Button onClick={downloadAsTxt} variant="outline" size="lg" className="gap-2">
              <Download className="h-4 w-4" /> Download .TXT
            </Button>
            <Button onClick={handleReset} variant="outline" size="lg" className="gap-2">
              <RotateCcw className="h-4 w-4" /> Process another
            </Button>
          </div>
        </div>
      )}
    </ToolPageLayout>
  );
};

export default PdfToWord;
