import { useState } from "react";
import { decodeHtmlEntities } from "@/tools/shared/htmlEntityCodec";
import { Presentation } from "lucide-react";
import { jsPDF } from "jspdf";
import ToolPageShell from "@/components/ToolPageShell";
import FileUploadZone from "@/components/FileUploadZone";
import ProcessingView from "@/components/ProcessingView";
import DownloadResult from "@/components/DownloadResult";
import { toast } from "sonner";
import { useToolRun } from "@/hooks/useToolRun";

type Stage = "upload" | "processing" | "done";

const PptToPdf = () => {
  const { run } = useToolRun("ppt-to-pdf");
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
      const JSZip = (await import("jszip")).default;
      const zip = await JSZip.loadAsync(await f.arrayBuffer());
      setProgress(30);

      const slideTexts: string[] = [];
      // Slides in their real order: slide2 before slide10.
      const slideNumber = (name: string) => Number(name.match(/slide(\d+)\.xml$/)?.[1] ?? 0);
      const slideFiles = Object.keys(zip.files)
        .filter((name) => /^ppt\/slides\/slide\d+\.xml$/.test(name))
        .sort((x, z) => slideNumber(x) - slideNumber(z));

      for (const slideFile of slideFiles) {
        const xml = await zip.files[slideFile].async("string");
        // One line per paragraph: the pieces of a sentence that differ only in formatting stay together.
        const paragraphs = (xml.match(/<a:p[ >][\s\S]*?<\/a:p>/g) || []).map((p) =>
          decodeHtmlEntities((p.match(/<a:t(?: [^>]*)?>[^<]*<\/a:t>/g) || []).map((t) => t.replace(/<\/?a:t[^>]*>/g, "")).join("")));
        slideTexts.push(paragraphs.filter((t) => t.trim() !== "").join("\n"));
      }

      setProgress(60);

      const doc = new jsPDF({ orientation: "landscape", unit: "pt", format: "a4" });
      const pageWidth = doc.internal.pageSize.getWidth();
      const pageHeight = doc.internal.pageSize.getHeight();

      slideTexts.forEach((text, i) => {
        if (i > 0) doc.addPage();

        doc.setFontSize(8);
        doc.setTextColor(150);
        doc.text(`Slide ${i + 1}`, 40, 30);

        doc.setFontSize(14);
        doc.setTextColor(0);
        const lines = doc.splitTextToSize(text || "(empty slide)", pageWidth - 80);
        let y = 60;
        for (const line of lines) {
          // A slide with more text than one page holds continues on the next page.
          if (y > pageHeight - 40) {
            doc.addPage();
            doc.setFontSize(8); doc.setTextColor(150);
            doc.text(`Slide ${i + 1} (continued)`, 40, 30);
            doc.setFontSize(14); doc.setTextColor(0);
            y = 60;
          }
          doc.text(line, 40, y);
          y += 20;
        }
      });

      setProgress(90);
      const pdfOutput = doc.output("arraybuffer");
      setProgress(100);
      return new Uint8Array(pdfOutput);
    }, { bytesIn: f.size, errorToast: "Failed to convert this PowerPoint file. Ensure it's a valid .pptx file." });

    if (out) { setResult(out); setStage("done"); } else { setStage("upload"); }
  };

  const handleReset = () => { setFile(null); setResult(null); setStage("upload"); };

  return (
    <ToolPageShell title="PowerPoint to PDF" description="Convert PPTX presentations to PDF" icon={Presentation} colorClass="bg-role-document">
      {stage === "upload" && (
        <FileUploadZone accept=".pptx" onFilesSelected={handleFileSelected} label="Drop your PowerPoint file here" sublabel="Upload a .PPTX file to convert" />
      )}
      {stage === "processing" && <ProcessingView progress={progress} message="Converting presentation to PDF..." />}
      {stage === "done" && result && <DownloadResult fileData={result} fileName={`${file?.name?.replace(".pptx", "") || "presentation"}.pdf`} onReset={handleReset} />}
    </ToolPageShell>
  );
};

export default PptToPdf;
