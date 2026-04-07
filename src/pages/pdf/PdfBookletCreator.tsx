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
      // Pad to multiple of 4
      const padded = Math.ceil(total / 4) * 4;
      const newDoc = await PDFDocument.create();

      for (let sheet = 0; sheet < padded / 2; sheet += 2) {
        // Front: last, first
        const frontLeft = padded - 1 - sheet;
        const frontRight = sheet;
        // Back: first+1, last-1
        const backLeft = sheet + 1;
        const backRight = padded - 2 - sheet;

        for (const [left, right] of [[frontLeft, frontRight], [backLeft, backRight]]) {
          const page = newDoc.addPage([842, 595]); // Landscape A4
          if (left < total) {
            const [emb] = await newDoc.copyPages(srcDoc, [left]);
            const { width, height } = emb.getSize();
            page.drawPage(emb, { x: 0, y: 0, width: 421, height: 595 });
          }
          if (right < total) {
            const [emb] = await newDoc.copyPages(srcDoc, [right]);
            page.drawPage(emb, { x: 421, y: 0, width: 421, height: 595 });
          }
        }
        setProgress(20 + Math.round((sheet / (padded / 2)) * 70));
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
