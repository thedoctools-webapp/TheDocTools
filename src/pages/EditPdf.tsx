import { useState } from "react";
import { Edit } from "lucide-react";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import ToolPageLayout from "@/components/ToolPageLayout";
import FileUploadZone from "@/components/FileUploadZone";
import ProcessingView from "@/components/ProcessingView";
import DownloadResult from "@/components/DownloadResult";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useToolRun } from "@/hooks/useToolRun";

type Stage = "upload" | "edit" | "processing" | "done";

interface TextAnnotation {
  text: string;
  page: number;
  x: number;
  y: number;
  fontSize: number;
}

const EditPdf = () => {
  const { run } = useToolRun("edit-pdf");
  const [file, setFile] = useState<File | null>(null);
  const [stage, setStage] = useState<Stage>("upload");
  const [pageCount, setPageCount] = useState(0);
  const [annotations, setAnnotations] = useState<TextAnnotation[]>([]);
  const [currentAnnotation, setCurrentAnnotation] = useState<TextAnnotation>({
    text: "", page: 1, x: 50, y: 700, fontSize: 12,
  });
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState<Uint8Array | null>(null);

  const handleFileSelected = async (files: File[]) => {
    const f = files[0];
    if (!f) return;
    setFile(f);
    const bytes = new Uint8Array(await f.arrayBuffer());
    const doc = await PDFDocument.load(bytes);
    setPageCount(doc.getPageCount());
    setStage("edit");
  };

  const addAnnotation = () => {
    if (!currentAnnotation.text.trim()) return;
    setAnnotations((prev) => [...prev, { ...currentAnnotation }]);
    setCurrentAnnotation({ text: "", page: currentAnnotation.page, x: 50, y: currentAnnotation.y - 20, fontSize: 12 });
  };

  const removeAnnotation = (index: number) => {
    setAnnotations((prev) => prev.filter((_, i) => i !== index));
  };

  const handleApply = async () => {
    if (!file) return;
    setStage("processing");
    setProgress(10);

    const out = await run(async () => {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const doc = await PDFDocument.load(bytes);
      const font = await doc.embedFont(StandardFonts.Helvetica);
      const pages = doc.getPages();
      setProgress(40);

      annotations.forEach((ann) => {
        const pageIndex = Math.min(ann.page - 1, pages.length - 1);
        if (pageIndex >= 0) {
          pages[pageIndex].drawText(ann.text, {
            x: ann.x,
            y: ann.y,
            size: ann.fontSize,
            font,
            color: rgb(0, 0, 0),
          });
        }
      });

      setProgress(80);
      return await doc.save();
    }, { bytesIn: file.size, errorToast: "Failed to apply edits. Please try again." });

    if (out) {
      setResult(out);
      setStage("done");
    } else {
      setStage("edit");
    }
  };

  const handleReset = () => {
    setFile(null); setAnnotations([]); setResult(null); setStage("upload");
  };

  return (
    <ToolPageLayout title="Edit PDF" description="Add text annotations to your PDF" icon={Edit} colorClass="bg-role-document">
      {stage === "upload" && (
        <FileUploadZone accept=".pdf" onFilesSelected={handleFileSelected} label="Drop your PDF file here" />
      )}
      {stage === "edit" && (
        <div className="space-y-6">
          <div className="rounded-xl border bg-card p-6 space-y-5">
            <p className="text-sm text-muted-foreground">
              <strong className="text-foreground">{file?.name}</strong> | {pageCount} pages
            </p>

            <div className="space-y-3">
              <Label className="text-base font-semibold">Add Text Annotation</Label>
              <Textarea
                value={currentAnnotation.text}
                onChange={(e) => setCurrentAnnotation((a) => ({ ...a, text: e.target.value }))}
                placeholder="Enter text to add..."
                rows={2}
              />
              <div className="grid grid-cols-4 gap-3">
                <div className="space-y-1">
                  <Label className="text-xs">Page</Label>
                  <Input type="number" min={1} max={pageCount} value={currentAnnotation.page}
                    onChange={(e) => setCurrentAnnotation((a) => ({ ...a, page: Number(e.target.value) }))} />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">X position</Label>
                  <Input type="number" min={0} value={currentAnnotation.x}
                    onChange={(e) => setCurrentAnnotation((a) => ({ ...a, x: Number(e.target.value) }))} />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Y position</Label>
                  <Input type="number" min={0} value={currentAnnotation.y}
                    onChange={(e) => setCurrentAnnotation((a) => ({ ...a, y: Number(e.target.value) }))} />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Font size</Label>
                  <Input type="number" min={6} max={72} value={currentAnnotation.fontSize}
                    onChange={(e) => setCurrentAnnotation((a) => ({ ...a, fontSize: Number(e.target.value) }))} />
                </div>
              </div>
              <Button onClick={addAnnotation} size="sm" disabled={!currentAnnotation.text.trim()}>Add Annotation</Button>
            </div>

            {annotations.length > 0 && (
              <div className="space-y-2">
                <Label className="text-sm font-semibold">Annotations ({annotations.length})</Label>
                {annotations.map((ann, i) => (
                  <div key={i} className="flex items-center gap-3 rounded-lg border bg-muted/50 p-2 text-sm">
                    <span className="flex-1 truncate">"{ann.text}" — Page {ann.page}, ({ann.x}, {ann.y})</span>
                    <button onClick={() => removeAnnotation(i)} className="text-muted-foreground hover:text-destructive text-xs">Remove</button>
                  </div>
                ))}
              </div>
            )}
          </div>
          <div className="flex justify-center">
            <Button onClick={handleApply} size="lg" disabled={annotations.length === 0}>
              Apply {annotations.length} annotation{annotations.length !== 1 ? "s" : ""}
            </Button>
          </div>
        </div>
      )}
      {stage === "processing" && <ProcessingView progress={progress} message="Applying edits..." />}
      {stage === "done" && result && <DownloadResult fileData={result} fileName={`edited_${file?.name}`} onReset={handleReset} />}
    </ToolPageLayout>
  );
};

export default EditPdf;
