import { useState } from "react";
import { Presentation } from "lucide-react";
import { jsPDF } from "jspdf";
import ToolPageLayout from "@/components/ToolPageLayout";
import FileUploadZone from "@/components/FileUploadZone";
import ProcessingView from "@/components/ProcessingView";
import DownloadResult from "@/components/DownloadResult";
import { toast } from "sonner";
import { useToolRun } from "@/hooks/useToolRun";

type Stage = "upload" | "processing" | "done";

const PptToPdf = () => {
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

    try {
      // For PPTX: extract text from the XML content inside the zip
      const JSZip = (await import("jszip")).default;
      const zip = await JSZip.loadAsync(await f.arrayBuffer());
      setProgress(30);

      const slideTexts: string[] = [];
      const slideFiles = Object.keys(zip.files)
        .filter((name) => name.match(/ppt\/slides\/slide\d+\.xml/))
        .sort();

      for (const slideFile of slideFiles) {
        const xml = await zip.files[slideFile].async("string");
        // Extract text from XML tags
        const textMatches = xml.match(/<a:t>([^<]*)<\/a:t>/g) || [];
        const texts = textMatches.map((t) => t.replace(/<\/?a:t>/g, ""));
        slideTexts.push(texts.join("\n"));
      }

      setProgress(60);

      // Generate PDF with slide content
      const doc = new jsPDF({ orientation: "landscape", unit: "pt", format: "a4" });
      const pageWidth = doc.internal.pageSize.getWidth();
      const pageHeight = doc.internal.pageSize.getHeight();

      slideTexts.forEach((text, i) => {
        if (i > 0) doc.addPage();

        // Slide header
        doc.setFontSize(8);
        doc.setTextColor(150);
        doc.text(`Slide ${i + 1}`, 40, 30);

        // Slide content
        doc.setFontSize(14);
        doc.setTextColor(0);
        const lines = doc.splitTextToSize(text || "(empty slide)", pageWidth - 80);
        let y = 60;
        for (const line of lines) {
          if (y > pageHeight - 40) break;
          doc.text(line, 40, y);
          y += 20;
        }
      });

      setProgress(90);
      const pdfOutput = doc.output("arraybuffer");
      setResult(new Uint8Array(pdfOutput));
      setProgress(100);
      setStage("done");
    } catch (err) {
      console.error("PPT to PDF failed:", err);
      toast.error("Failed to convert this PowerPoint file. Ensure it's a valid .pptx file.");
      setStage("upload");
    }
  };

  const handleReset = () => { setFile(null); setResult(null); setStage("upload"); };

  return (
    <ToolPageLayout title="PowerPoint to PDF" description="Convert PPTX presentations to PDF" icon={Presentation} colorClass="bg-tool-ppt-pdf">
      {stage === "upload" && (
        <FileUploadZone accept=".pptx" onFilesSelected={handleFileSelected} label="Drop your PowerPoint file here" sublabel="Upload a .PPTX file to convert" />
      )}
      {stage === "processing" && <ProcessingView progress={progress} message="Converting presentation to PDF..." />}
      {stage === "done" && result && <DownloadResult fileData={result} fileName={`${file?.name?.replace(".pptx", "") || "presentation"}.pdf`} onReset={handleReset} />}
    </ToolPageLayout>
  );
};

export default PptToPdf;
