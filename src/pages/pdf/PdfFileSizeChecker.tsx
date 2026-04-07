import { useState } from "react";
import { FileCheck } from "lucide-react";
import { PDFDocument } from "pdf-lib";
import ToolPageLayout from "@/components/ToolPageLayout";
import FileUploadZone from "@/components/FileUploadZone";
import { toast } from "sonner";

const PdfFileSizeChecker = () => {
  const [info, setInfo] = useState<{ name: string; bytes: number; pages: number; creator: string; producer: string } | null>(null);

  const handleFileSelected = async (files: File[]) => {
    const f = files[0]; if (!f) return;
    try {
      const bytes = new Uint8Array(await f.arrayBuffer());
      const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
      setInfo({
        name: f.name, bytes: f.size, pages: doc.getPageCount(),
        creator: doc.getCreator() || "Unknown", producer: doc.getProducer() || "Unknown",
      });
    } catch { toast.error("Failed to read PDF."); }
  };

  const fmt = (b: number) => b > 1048576 ? `${(b / 1048576).toFixed(2)} MB` : `${(b / 1024).toFixed(1)} KB`;

  return (
    <ToolPageLayout title="PDF File Size Checker" description="Check file size and basic info of your PDF" icon={FileCheck} colorClass="bg-tool-metadata">
      {!info && <FileUploadZone accept=".pdf" onFilesSelected={handleFileSelected} label="Drop your PDF file here" />}
      {info && (
        <div className="space-y-4 py-8 max-w-md mx-auto">
          <h3 className="font-semibold text-foreground text-center">{info.name}</h3>
          <div className="rounded-xl border bg-card p-6 space-y-3">
            <div className="flex justify-between"><span className="text-muted-foreground">File Size</span><span className="font-semibold text-foreground">{fmt(info.bytes)}</span></div>
            <div className="flex justify-between"><span className="text-muted-foreground">Exact Bytes</span><span className="font-mono text-foreground">{info.bytes.toLocaleString()}</span></div>
            <div className="flex justify-between"><span className="text-muted-foreground">Pages</span><span className="font-semibold text-foreground">{info.pages}</span></div>
            <div className="flex justify-between"><span className="text-muted-foreground">Creator</span><span className="text-foreground">{info.creator}</span></div>
            <div className="flex justify-between"><span className="text-muted-foreground">Producer</span><span className="text-foreground">{info.producer}</span></div>
          </div>
          <div className="text-center"><button onClick={() => setInfo(null)} className="text-sm text-primary underline">Check another PDF</button></div>
        </div>
      )}
    </ToolPageLayout>
  );
};

export default PdfFileSizeChecker;
