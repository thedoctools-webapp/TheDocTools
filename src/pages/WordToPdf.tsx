import { useState } from "react";
import { FileInput } from "lucide-react";
import mammoth from "mammoth";
import { jsPDF } from "jspdf";
import ToolPageShell from "@/components/ToolPageShell";
import FileUploadZone from "@/components/FileUploadZone";
import ProcessingView from "@/components/ProcessingView";
import DownloadResult from "@/components/DownloadResult";
import { toast } from "sonner";
import { useToolRun } from "@/hooks/useToolRun";

type Stage = "upload" | "processing" | "done";

const WordToPdf = () => {
  const { run } = useToolRun("word-to-pdf");
  const [file, setFile] = useState<File | null>(null);
  const [stage, setStage] = useState<Stage>("upload");
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState<Uint8Array | null>(null);

  const handleFileSelected = async (files: File[]) => {
    const f = files[0];
    if (!f) return;
    setFile(f);
    setStage("processing");
    setProgress(10);

    const out = await run(async () => {
      const arrayBuffer = await f.arrayBuffer();
      setProgress(30);

      const { value: text } = await mammoth.extractRawText({ arrayBuffer });
      setProgress(60);

      const doc = new jsPDF({ unit: "pt", format: "a4" });
      const pageWidth = doc.internal.pageSize.getWidth();
      const margin = 40;
      const maxWidth = pageWidth - margin * 2;
      const fontSize = 11;
      doc.setFontSize(fontSize);

      const lines = doc.splitTextToSize(text, maxWidth);
      const lineHeight = fontSize * 1.5;
      const pageHeight = doc.internal.pageSize.getHeight();
      let y = margin + fontSize;

      for (let i = 0; i < lines.length; i++) {
        if (y + lineHeight > pageHeight - margin) {
          doc.addPage();
          y = margin + fontSize;
        }
        doc.text(lines[i], margin, y);
        y += lineHeight;
      }

      setProgress(90);
      const pdfOutput = doc.output("arraybuffer");
      setProgress(100);
      return new Uint8Array(pdfOutput);
    }, { bytesIn: f.size, errorToast: "Failed to convert this Word document. Ensure it's a valid .docx file." });

    if (out) {
      setResult(out);
      setStage("done");
    } else {
      setStage("upload");
    }
  };

  const handleReset = () => {
    setFile(null); setResult(null); setStage("upload"); setProgress(0);
  };

  return (
    <ToolPageShell title="Word to PDF" description="Put the text of a .docx document on A4 PDF pages. Text only: fonts, pictures and tables are not carried over." icon={FileInput} colorClass="bg-role-document">
      {stage === "upload" && (
        <FileUploadZone accept=".docx" onFilesSelected={handleFileSelected} label="Drop your Word document here" sublabel="Upload a .DOCX file to convert to PDF" />
      )}
      {stage === "processing" && <ProcessingView progress={progress} message="Converting Word to PDF..." />}
      {stage === "done" && result && (
        <DownloadResult fileData={result} fileName={`${file?.name?.replace(/\.(docx?)/i, "") || "document"}.pdf`} onReset={handleReset} />
      )}
    </ToolPageShell>
  );
};

export default WordToPdf;
