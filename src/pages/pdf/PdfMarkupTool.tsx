import { useState } from "react";
import { wrapText } from "@/lib/wrapText";
import { Highlighter } from "lucide-react";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import ToolPageLayout from "@/components/ToolPageLayout";
import FileUploadZone from "@/components/FileUploadZone";
import ProcessingView from "@/components/ProcessingView";
import DownloadResult from "@/components/DownloadResult";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";

type Stage = "upload" | "options" | "processing" | "done";

const PdfMarkupTool = () => {
  const [file, setFile] = useState<File | null>(null);
  const [stage, setStage] = useState<Stage>("upload");
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState<Uint8Array | null>(null);
  const [notes, setNotes] = useState("");
  const [pageNum, setPageNum] = useState("1");

  const handleFileSelected = (files: File[]) => { setFile(files[0]); setStage("options"); };

  const handleProcess = async () => {
    if (!file || !notes) { toast.error("Enter markup notes."); return; }
    setStage("processing"); setProgress(20);
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
      const font = await doc.embedFont(StandardFonts.Helvetica);
      const pi = Math.min(Math.max(0, parseInt(pageNum) - 1), doc.getPageCount() - 1);
      const page = doc.getPages()[pi];
      const { width } = page.getSize();
      // Notes are wrapped inside the box, never cut short.
      const lines = wrapText(notes, 180, (t) => font.widthOfTextAtSize(t, 9));
      const boxH = lines.length * 14 + 30;
      // Yellow highlight box
      page.drawRectangle({ x: width - 220, y: 20, width: 200, height: boxH, color: rgb(1, 1, 0.7), borderColor: rgb(0.9, 0.8, 0), borderWidth: 1, opacity: 0.9 });
      lines.forEach((line, i) => {
        if (line) page.drawText(line, { x: width - 210, y: 20 + boxH - 20 - i * 14, size: 9, font, color: rgb(0.2, 0.2, 0.2) });
      });
      setProgress(80);
      setResult(await doc.save());
      setStage("done");
    } catch (err) {
      console.error(err);
      toast.error("Failed to add markup.");
      setStage("upload");
    }
  };

  const handleReset = () => { setFile(null); setResult(null); setStage("upload"); setNotes(""); };

  return (
    <ToolPageLayout title="PDF Markup Tool" description="Add markup notes and highlight boxes to PDFs" icon={Highlighter} colorClass="bg-role-document">
      {stage === "upload" && <FileUploadZone accept=".pdf" onFilesSelected={handleFileSelected} label="Drop your PDF file here" />}
      {stage === "options" && (
        <div className="space-y-4 py-6 max-w-md mx-auto">
          <div><Label>Page</Label><Input type="number" min={1} value={pageNum} onChange={e => setPageNum(e.target.value)} className="mt-1" /></div>
          <div><Label>Markup Notes</Label><Textarea value={notes} onChange={e => setNotes(e.target.value)} rows={4} className="mt-1" placeholder="Enter markup notes..." /></div>
          <Button onClick={handleProcess} size="lg" className="w-full">Add Markup</Button>
        </div>
      )}
      {stage === "processing" && <ProcessingView progress={progress} message="Adding markup..." />}
      {stage === "done" && result && <DownloadResult fileData={result} fileName={`markup_${file?.name}`} onReset={handleReset} />}
    </ToolPageLayout>
  );
};

export default PdfMarkupTool;
