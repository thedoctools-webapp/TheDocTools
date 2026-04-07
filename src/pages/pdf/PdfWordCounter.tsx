import { useState } from "react";
import { AlignLeft } from "lucide-react";
import * as pdfjsLib from "pdfjs-dist";
import ToolPageLayout from "@/components/ToolPageLayout";
import FileUploadZone from "@/components/FileUploadZone";
import ProcessingView from "@/components/ProcessingView";
import { toast } from "sonner";

pdfjsLib.GlobalWorkerOptions.workerSrc = `//cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjsLib.version}/pdf.worker.min.js`;

const PdfWordCounter = () => {
  const [stage, setStage] = useState<"upload" | "processing" | "done">("upload");
  const [progress, setProgress] = useState(0);
  const [stats, setStats] = useState<{ words: number; chars: number; pages: number; name: string } | null>(null);

  const handleFileSelected = async (files: File[]) => {
    const f = files[0]; if (!f) return;
    setStage("processing"); setProgress(10);
    try {
      const bytes = new Uint8Array(await f.arrayBuffer());
      const doc = await pdfjsLib.getDocument({ data: bytes }).promise;
      let totalText = "";
      for (let i = 1; i <= doc.numPages; i++) {
        const page = await doc.getPage(i);
        const content = await page.getTextContent();
        totalText += content.items.map((item: any) => item.str).join(" ") + " ";
        setProgress(10 + Math.round((i / doc.numPages) * 80));
      }
      const words = totalText.trim().split(/\s+/).filter(w => w.length > 0).length;
      setStats({ words, chars: totalText.trim().length, pages: doc.numPages, name: f.name });
      setStage("done");
    } catch { toast.error("Failed to read PDF."); setStage("upload"); }
  };

  return (
    <ToolPageLayout title="PDF Word Counter" description="Count words and characters in your PDF" icon={AlignLeft} colorClass="bg-tool-page-numbers">
      {stage === "upload" && <FileUploadZone accept=".pdf" onFilesSelected={handleFileSelected} label="Drop your PDF file here" />}
      {stage === "processing" && <ProcessingView progress={progress} message="Counting words..." />}
      {stage === "done" && stats && (
        <div className="text-center space-y-6 py-12">
          <p className="text-sm text-muted-foreground">{stats.name}</p>
          <div className="grid grid-cols-3 gap-6">
            <div><div className="text-4xl font-bold text-primary">{stats.words.toLocaleString()}</div><p className="text-sm text-muted-foreground">Words</p></div>
            <div><div className="text-4xl font-bold text-primary">{stats.chars.toLocaleString()}</div><p className="text-sm text-muted-foreground">Characters</p></div>
            <div><div className="text-4xl font-bold text-primary">{stats.pages}</div><p className="text-sm text-muted-foreground">Pages</p></div>
          </div>
          <button onClick={() => { setStats(null); setStage("upload"); }} className="text-sm text-primary underline">Check another PDF</button>
        </div>
      )}
    </ToolPageLayout>
  );
};

export default PdfWordCounter;
