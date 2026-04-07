import { useState } from "react";
import { BookOpen } from "lucide-react";
import { PDFDocument } from "pdf-lib";
import ToolPageLayout from "@/components/ToolPageLayout";
import FileUploadZone from "@/components/FileUploadZone";
import ProcessingView from "@/components/ProcessingView";
import DownloadResult from "@/components/DownloadResult";
import { toast } from "sonner";

type Stage = "upload" | "processing" | "done";

const PdfBookletCreator = () => {
  const [file, setFile] = useState<File | null>(null);
  const [stage, setStage] = useState<Stage>("upload");
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState<Uint8Array | null>(null);

  const handleFileSelected = async (files: File[]) => {
    const f = files[0]; if (!f) return;
    setFile(f); setStage("processing"); setProgress(20);
    try {
      const bytes = new Uint8Array(await f.arrayBuffer());
      const srcDoc = await PDFDocument.load(bytes, { ignoreEncryption: true });
      const total = srcDoc.getPageCount();
      const padded = Math.ceil(total / 4) * 4;
      const newDoc = await PDFDocument.create();

      // Booklet ordering: for each sheet, front has [last, first], back has [first+1, last-1]
      const order: number[] = [];
      for (let i = 0; i < padded / 2; i++) {
        const sheet = Math.floor(i / 2);
        const isFront = i % 2 === 0;
        if (isFront) {
          order.push(padded - 1 - sheet * 2, sheet * 2);
        } else {
          order.push(sheet * 2 + 1, padded - 2 - sheet * 2);
        }
      }

      // Copy valid pages in booklet order
      for (let i = 0; i < order.length; i++) {
        const pi = order[i];
        if (pi < total) {
          const [page] = await newDoc.copyPages(srcDoc, [pi]);
          newDoc.addPage(page);
        } else {
          // Add blank page for padding
          newDoc.addPage();
        }
        setProgress(20 + Math.round((i / order.length) * 70));
      }

      setResult(await newDoc.save());
      setStage("done");
    } catch (err) {
      console.error(err);
      toast.error("Failed to create booklet.");
      setStage("upload");
    }
  };

  const handleReset = () => { setFile(null); setResult(null); setStage("upload"); };

  return (
    <ToolPageLayout title="PDF Booklet Creator" description="Rearrange pages for booklet/saddle-stitch printing" icon={BookOpen} colorClass="bg-tool-organize">
      {stage === "upload" && <FileUploadZone accept=".pdf" onFilesSelected={handleFileSelected} label="Drop your PDF file here" sublabel="Pages will be rearranged for booklet printing" />}
      {stage === "processing" && <ProcessingView progress={progress} message="Creating booklet layout..." />}
      {stage === "done" && result && <DownloadResult fileData={result} fileName={`booklet_${file?.name}`} onReset={handleReset} />}
    </ToolPageLayout>
  );
};

export default PdfBookletCreator;
