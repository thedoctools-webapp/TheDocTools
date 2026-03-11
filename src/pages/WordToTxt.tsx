import { useState } from "react";
import { FileText } from "lucide-react";
import mammoth from "mammoth";
import ToolPageLayout from "@/components/ToolPageLayout";
import FileUploadZone from "@/components/FileUploadZone";
import ProcessingView from "@/components/ProcessingView";
import DownloadResultFile from "@/components/DownloadResultFile";
import RelatedToolsGrid from "@/components/RelatedToolsGrid";
import FAQSection from "@/components/FAQSection";
import { toast } from "sonner";

type Stage = "upload" | "processing" | "done";

const WordToTxt = () => {
  const [file, setFile] = useState<File | null>(null);
  const [stage, setStage] = useState<Stage>("upload");
  const [progress, setProgress] = useState(0);
  const [resultBlob, setResultBlob] = useState<Blob | null>(null);
  const [preview, setPreview] = useState("");

  const handleFileSelected = async (files: File[]) => {
    const f = files[0]; if (!f) return;
    setFile(f); setStage("processing"); setProgress(20);
    try {
      const arrayBuffer = await f.arrayBuffer();
      setProgress(50);
      const result = await mammoth.extractRawText({ arrayBuffer });
      setProgress(80);
      const blob = new Blob([result.value], { type: "text/plain" });
      setResultBlob(blob);
      setPreview(result.value.slice(0, 500));
      setProgress(100); setStage("done");
    } catch (err) { console.error(err); toast.error("Failed to extract text from Word document."); setStage("upload"); }
  };

  const handleReset = () => { setFile(null); setResultBlob(null); setPreview(""); setStage("upload"); };

  return (
    <ToolPageLayout title="Word to TXT" description="Extract plain text from Word documents" icon={FileText} colorClass="bg-tool-word-txt">
      {stage === "upload" && <FileUploadZone accept=".docx,.doc" onFilesSelected={handleFileSelected} label="Drop your Word document here" />}
      {stage === "processing" && <ProcessingView progress={progress} message="Extracting text..." />}
      {stage === "done" && resultBlob && (
        <div>
          <DownloadResultFile blob={resultBlob} fileName={`${file?.name?.replace(/\.(docx|doc)$/i, "")}.txt`} onReset={handleReset} />
          {preview && (
            <div className="mt-6 rounded-lg border bg-card p-4">
              <h3 className="text-sm font-medium text-foreground mb-2">Preview</h3>
              <pre className="text-xs text-muted-foreground max-h-48 overflow-auto whitespace-pre-wrap">{preview}</pre>
            </div>
          )}
        </div>
      )}
      <FAQSection toolName="Word to TXT" />
      <RelatedToolsGrid currentToolHref="/word-to-txt" />
    </ToolPageLayout>
  );
};

export default WordToTxt;
