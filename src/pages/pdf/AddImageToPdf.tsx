import { useState } from "react";
import { ImagePlus } from "lucide-react";
import { PDFDocument } from "pdf-lib";
import ToolPageLayout from "@/components/ToolPageLayout";
import FileUploadZone from "@/components/FileUploadZone";
import ProcessingView from "@/components/ProcessingView";
import DownloadResult from "@/components/DownloadResult";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";

type Stage = "upload-pdf" | "upload-image" | "options" | "processing" | "done";

const AddImageToPdf = () => {
  const [pdfFile, setPdfFile] = useState<File | null>(null);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [stage, setStage] = useState<Stage>("upload-pdf");
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState<Uint8Array | null>(null);
  const [pageNum, setPageNum] = useState("1");
  const [x, setX] = useState("50");
  const [y, setY] = useState("50");
  const [w, setW] = useState("200");

  const handlePdfSelected = (files: File[]) => { setPdfFile(files[0]); setStage("upload-image"); };
  const handleImageSelected = (files: File[]) => { setImageFile(files[0]); setStage("options"); };

  const handleProcess = async () => {
    if (!pdfFile || !imageFile) return;
    setStage("processing");
    setProgress(20);
    try {
      const pdfBytes = new Uint8Array(await pdfFile.arrayBuffer());
      const imgBytes = new Uint8Array(await imageFile.arrayBuffer());
      const doc = await PDFDocument.load(pdfBytes, { ignoreEncryption: true });
      setProgress(40);
      const isPng = imageFile.type === "image/png";
      const img = isPng ? await doc.embedPng(imgBytes) : await doc.embedJpg(imgBytes);
      const dims = img.scale(Number(w) / img.width);
      const pi = Math.min(Math.max(0, parseInt(pageNum) - 1), doc.getPageCount() - 1);
      const page = doc.getPages()[pi];
      page.drawImage(img, { x: Number(x), y: Number(y), width: dims.width, height: dims.height });
      setProgress(80);
      setResult(await doc.save());
      setStage("done");
    } catch (err) {
      console.error(err);
      toast.error("Failed to add image to PDF.");
      setStage("upload-pdf");
    }
  };

  const handleReset = () => { setPdfFile(null); setImageFile(null); setResult(null); setStage("upload-pdf"); };

  return (
    <ToolPageLayout title="Add Image to PDF" description="Insert images into your PDF pages" icon={ImagePlus} colorClass="bg-role-document">
      {stage === "upload-pdf" && <FileUploadZone accept=".pdf" onFilesSelected={handlePdfSelected} label="Drop your PDF file here" />}
      {stage === "upload-image" && <FileUploadZone accept="image/*" onFilesSelected={handleImageSelected} label="Now drop the image to insert" />}
      {stage === "options" && (
        <div className="space-y-4 py-6 max-w-md mx-auto">
          <p className="text-sm text-muted-foreground"><strong className="text-foreground">{pdfFile?.name}</strong> + <strong className="text-foreground">{imageFile?.name}</strong></p>
          <div className="grid grid-cols-2 gap-4">
            <div><Label>Page</Label><Input type="number" min={1} value={pageNum} onChange={e => setPageNum(e.target.value)} /></div>
            <div><Label>Width (pt)</Label><Input type="number" min={10} value={w} onChange={e => setW(e.target.value)} /></div>
            <div><Label>X Position</Label><Input type="number" value={x} onChange={e => setX(e.target.value)} /></div>
            <div><Label>Y Position</Label><Input type="number" value={y} onChange={e => setY(e.target.value)} /></div>
          </div>
          <Button onClick={handleProcess} size="lg" className="w-full">Add Image</Button>
        </div>
      )}
      {stage === "processing" && <ProcessingView progress={progress} message="Adding image..." />}
      {stage === "done" && result && <DownloadResult fileData={result} fileName={`image_added_${pdfFile?.name}`} onReset={handleReset} />}
    </ToolPageLayout>
  );
};

export default AddImageToPdf;
