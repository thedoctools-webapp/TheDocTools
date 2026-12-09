import { useState } from "react";
import { Code } from "lucide-react";
import mammoth from "mammoth";
import { sanitizeDocumentHtml } from "@/lib/safeHtml";
import ToolPageLayout from "@/components/ToolPageLayout";
import FileUploadZone from "@/components/FileUploadZone";
import ProcessingView from "@/components/ProcessingView";
import DownloadResultFile from "@/components/DownloadResultFile";
import RelatedToolsGrid from "@/components/RelatedToolsGrid";
import FAQSection from "@/components/FAQSection";
import { toast } from "sonner";
import { encodeHtmlEntities } from "@/tools/shared/htmlEntityCodec";

type Stage = "upload" | "processing" | "done";

const WordToHtml = () => {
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
      const converted = await mammoth.convertToHtml({ arrayBuffer });
      // A Word file can carry script links; clean the HTML before it is shown or saved.
      const result = { value: sanitizeDocumentHtml(converted.value) };
      const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${encodeHtmlEntities(f.name)}</title><style>body{font-family:system-ui,sans-serif;max-width:800px;margin:2rem auto;padding:0 1rem;line-height:1.6}</style></head><body>${result.value}</body></html>`;
      setProgress(80);
      const blob = new Blob([html], { type: "text/html" });
      setResultBlob(blob);
      setPreview(sanitizeDocumentHtml(result.value.slice(0, 500)));
      setProgress(100); setStage("done");
    } catch (err) { console.error(err); toast.error("Failed to convert Word to HTML."); setStage("upload"); }
  };

  const handleReset = () => { setFile(null); setResultBlob(null); setPreview(""); setStage("upload"); };

  return (
    <ToolPageLayout title="Word to HTML" description="Convert DOCX documents to clean HTML" icon={Code} colorClass="bg-role-document">
      {stage === "upload" && <FileUploadZone accept=".docx,.doc" onFilesSelected={handleFileSelected} label="Drop your Word document here" />}
      {stage === "processing" && <ProcessingView progress={progress} message="Converting to HTML..." />}
      {stage === "done" && resultBlob && (
        <div>
          <DownloadResultFile blob={resultBlob} fileName={`${file?.name?.replace(/\.(docx|doc)$/i, "")}.html`} onReset={handleReset} />
          {preview && (
            <div className="mt-6 rounded-lg border bg-card p-4">
              <h3 className="text-sm font-medium text-foreground mb-2">Preview</h3>
              <div className="text-xs text-muted-foreground max-h-48 overflow-auto" dangerouslySetInnerHTML={{ __html: preview }} />
            </div>
          )}
        </div>
      )}
      <FAQSection toolName="Word to HTML" />
      <RelatedToolsGrid currentToolHref="/word-to-html" />
    </ToolPageLayout>
  );
};

export default WordToHtml;
