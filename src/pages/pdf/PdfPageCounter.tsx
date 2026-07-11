import { useState } from "react";
import { Hash } from "lucide-react";
import ToolPageLayout from "@/components/ToolPageLayout";
import FileUploadZone from "@/components/FileUploadZone";
import { useHeavyTaskWorker } from "@/hooks/useHeavyTaskWorker";
import { toast } from "sonner";

const PdfPageCounter = () => {
  const [info, setInfo] = useState<{ name: string; pages: number; size: string } | null>(null);
  const { run } = useHeavyTaskWorker();

  const handleFileSelected = async (files: File[]) => {
    const f = files[0]; if (!f) return;
    try {
      const buf = await f.arrayBuffer();
      const pages = await run<number>({ op: "pdfPageCount", payload: buf });
      setInfo({ name: f.name, pages, size: (f.size / 1024).toFixed(1) });
    } catch { toast.error("Failed to read PDF."); }
  };

  return (
    <ToolPageLayout title="PDF Page Counter" description="Instantly count the number of pages in a PDF" icon={Hash} colorClass="bg-role-document">
      {!info && <FileUploadZone accept=".pdf" onFilesSelected={handleFileSelected} label="Drop your PDF file here" sublabel="We'll count the pages instantly" />}
      {info && (
        <div className="text-center space-y-6 py-12">
          <p className="text-sm text-muted-foreground">{info.name} ({info.size} KB)</p>
          <div className="text-6xl font-bold text-primary">{info.pages}</div>
          <p className="text-lg text-muted-foreground">page{info.pages !== 1 ? "s" : ""}</p>
          <button onClick={() => setInfo(null)} className="text-sm text-primary underline">Check another PDF</button>
        </div>
      )}
    </ToolPageLayout>
  );
};

export default PdfPageCounter;
