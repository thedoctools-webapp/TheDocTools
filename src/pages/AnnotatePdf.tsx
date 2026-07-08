import { useState } from "react";
import { StickyNote } from "lucide-react";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import ToolPageLayout from "@/components/ToolPageLayout";
import FileUploadZone from "@/components/FileUploadZone";
import ProcessingView from "@/components/ProcessingView";
import DownloadResult from "@/components/DownloadResult";
import RelatedToolsGrid from "@/components/RelatedToolsGrid";
import FAQSection from "@/components/FAQSection";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import { useToolRun } from "@/hooks/useToolRun";

type Stage = "upload" | "options" | "processing" | "done";

const AnnotatePdf = () => {
  const { run } = useToolRun("annotate-pdf");
  const [file, setFile] = useState<File | null>(null);
  const [stage, setStage] = useState<Stage>("upload");
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState<Uint8Array | null>(null);
  const [annotationText, setAnnotationText] = useState("");
  const [pageNum, setPageNum] = useState("1");

  const handleFileSelected = (files: File[]) => { setFile(files[0]); setStage("options"); };

  const handleProcess = async () => {
    if (!file || !annotationText) { toast.error("Enter annotation text."); return; }
    setStage("processing"); setProgress(10);
    const out = await run(async () => {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
      const font = await doc.embedFont(StandardFonts.Helvetica);
      const pageIndex = Math.max(0, parseInt(pageNum, 10) - 1);
      const pages = doc.getPages();
      const page = pages[Math.min(pageIndex, pages.length - 1)];
      setProgress(50);
      const { width } = page.getSize();
      const lines = annotationText.split("\n");
      const padding = 20;
      const lineHeight = 14;
      const boxHeight = lines.length * lineHeight + padding * 2;
      page.drawRectangle({ x: 20, y: 20, width: width - 40, height: boxHeight, color: rgb(1, 0.98, 0.8), borderColor: rgb(0.9, 0.85, 0.5), borderWidth: 1 });
      lines.forEach((line, i) => {
        page.drawText(line, { x: 20 + padding, y: 20 + boxHeight - padding - i * lineHeight, size: 10, font, color: rgb(0.2, 0.2, 0.2) });
      });
      setProgress(80);
      return await doc.save();
    }, { bytesIn: file.size, errorToast: "Failed to annotate PDF" });
    if (out) { setResult(out); setProgress(100); setStage("done"); }
    else { setStage("options"); }
  };

  const handleReset = () => { setFile(null); setResult(null); setStage("upload"); setAnnotationText(""); };

  return (
    <ToolPageLayout title="Annotate PDF" description="Add text annotations and notes to PDF" icon={StickyNote} colorClass="bg-role-document">
      {stage === "upload" && <FileUploadZone accept=".pdf" onFilesSelected={handleFileSelected} label="Drop your PDF to annotate" />}
      {stage === "options" && (
        <div className="space-y-4 py-6">
          <div><label className="text-sm font-medium text-foreground">Page Number</label><Input type="number" min="1" value={pageNum} onChange={(e) => setPageNum(e.target.value)} className="mt-1" /></div>
          <div><label className="text-sm font-medium text-foreground">Annotation Text</label><Textarea value={annotationText} onChange={(e) => setAnnotationText(e.target.value)} placeholder="Enter your annotation..." className="mt-1" rows={4} /></div>
          <Button onClick={handleProcess} size="lg" className="w-full">Add Annotation</Button>
        </div>
      )}
      {stage === "processing" && <ProcessingView progress={progress} message="Adding annotation..." />}
      {stage === "done" && result && <DownloadResult fileData={result} fileName={`annotated_${file?.name}`} onReset={handleReset} />}
      <FAQSection toolName="Annotate PDF" />
      <RelatedToolsGrid currentToolHref="/annotate-pdf" />
    </ToolPageLayout>
  );
};

export default AnnotatePdf;
