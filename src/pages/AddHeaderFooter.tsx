import { useState } from "react";
import { BookOpen } from "lucide-react";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import ToolPageLayout from "@/components/ToolPageLayout";
import FileUploadZone from "@/components/FileUploadZone";
import ProcessingView from "@/components/ProcessingView";
import DownloadResult from "@/components/DownloadResult";
import RelatedToolsGrid from "@/components/RelatedToolsGrid";
import FAQSection from "@/components/FAQSection";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";

type Stage = "upload" | "options" | "processing" | "done";

const AddHeaderFooter = () => {
  const [file, setFile] = useState<File | null>(null);
  const [stage, setStage] = useState<Stage>("upload");
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState<Uint8Array | null>(null);
  const [headerText, setHeaderText] = useState("");
  const [footerText, setFooterText] = useState("");

  const handleFileSelected = (files: File[]) => { setFile(files[0]); setStage("options"); };

  const handleProcess = async () => {
    if (!file || (!headerText && !footerText)) { toast.error("Enter header or footer text."); return; }
    setStage("processing"); setProgress(10);
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      setProgress(30);
      const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
      const font = await doc.embedFont(StandardFonts.Helvetica);
      const pages = doc.getPages();
      setProgress(50);
      for (const page of pages) {
        const { width, height } = page.getSize();
        if (headerText) {
          const tw = font.widthOfTextAtSize(headerText, 10);
          page.drawText(headerText, { x: (width - tw) / 2, y: height - 30, size: 10, font, color: rgb(0.3, 0.3, 0.3) });
        }
        if (footerText) {
          const tw = font.widthOfTextAtSize(footerText, 10);
          page.drawText(footerText, { x: (width - tw) / 2, y: 20, size: 10, font, color: rgb(0.3, 0.3, 0.3) });
        }
      }
      setProgress(80);
      const pdfBytes = await doc.save();
      setResult(pdfBytes);
      setProgress(100); setStage("done");
    } catch (err) { console.error(err); toast.error("Failed to add header/footer."); setStage("upload"); }
  };

  const handleReset = () => { setFile(null); setResult(null); setStage("upload"); setHeaderText(""); setFooterText(""); };

  return (
    <ToolPageLayout title="Add Header/Footer" description="Insert headers and footers on every page" icon={BookOpen} colorClass="bg-tool-header-footer">
      {stage === "upload" && <FileUploadZone accept=".pdf" onFilesSelected={handleFileSelected} label="Drop your PDF file here" />}
      {stage === "options" && (
        <div className="space-y-4 py-6">
          <div><label className="text-sm font-medium text-foreground">Header Text</label><Input value={headerText} onChange={(e) => setHeaderText(e.target.value)} placeholder="e.g. Confidential Document" className="mt-1" /></div>
          <div><label className="text-sm font-medium text-foreground">Footer Text</label><Input value={footerText} onChange={(e) => setFooterText(e.target.value)} placeholder="e.g. Page footer text" className="mt-1" /></div>
          <Button onClick={handleProcess} size="lg" className="w-full">Add Header/Footer</Button>
        </div>
      )}
      {stage === "processing" && <ProcessingView progress={progress} message="Adding header and footer..." />}
      {stage === "done" && result && <DownloadResult fileData={result} fileName={`headerfooter_${file?.name}`} onReset={handleReset} />}
      <FAQSection toolName="Add Header/Footer" />
      <RelatedToolsGrid currentToolHref="/add-header-footer" />
    </ToolPageLayout>
  );
};

export default AddHeaderFooter;
