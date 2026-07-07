import { useState } from "react";
import { Info } from "lucide-react";
import { PDFDocument } from "pdf-lib";
import ToolPageLayout from "@/components/ToolPageLayout";
import FileUploadZone from "@/components/FileUploadZone";
import ProcessingView from "@/components/ProcessingView";
import DownloadResult from "@/components/DownloadResult";
import RelatedToolsGrid from "@/components/RelatedToolsGrid";
import FAQSection from "@/components/FAQSection";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import { useToolRun } from "@/hooks/useToolRun";

type Stage = "upload" | "options" | "processing" | "done";

const PdfMetadataEditor = () => {
  const { run } = useToolRun("pdf-metadata-editor");
  const [file, setFile] = useState<File | null>(null);
  const [stage, setStage] = useState<Stage>("upload");
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState<Uint8Array | null>(null);
  const [meta, setMeta] = useState({ title: "", author: "", subject: "", keywords: "", creator: "" });

  const handleFileSelected = async (files: File[]) => {
    const f = files[0]; if (!f) return; setFile(f);
    try {
      const bytes = new Uint8Array(await f.arrayBuffer());
      const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
      setMeta({
        title: doc.getTitle() || "",
        author: doc.getAuthor() || "",
        subject: doc.getSubject() || "",
        keywords: (doc.getKeywords() || ""),
        creator: doc.getCreator() || "",
      });
      setStage("options");
    } catch (err) { console.error(err); toast.error("Could not read PDF metadata."); }
  };

  const handleProcess = async () => {
    if (!file) return; setStage("processing"); setProgress(20);
    const out = await run(async () => {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
      setProgress(50);
      if (meta.title) doc.setTitle(meta.title);
      if (meta.author) doc.setAuthor(meta.author);
      if (meta.subject) doc.setSubject(meta.subject);
      if (meta.keywords) doc.setKeywords([meta.keywords]);
      if (meta.creator) doc.setCreator(meta.creator);
      setProgress(80);
      const pdfBytes = await doc.save();
      setProgress(100);
      return pdfBytes;
    }, { bytesIn: file.size, errorToast: "Failed to update metadata." });
    if (out) { setResult(out); setStage("done"); } else { setStage("upload"); }
  };

  const handleReset = () => { setFile(null); setResult(null); setStage("upload"); setMeta({ title: "", author: "", subject: "", keywords: "", creator: "" }); };

  return (
    <ToolPageLayout title="PDF Metadata Editor" description="Edit title, author and document properties" icon={Info} colorClass="bg-tool-metadata">
      {stage === "upload" && <FileUploadZone accept=".pdf" onFilesSelected={handleFileSelected} label="Drop your PDF to edit metadata" />}
      {stage === "options" && (
        <div className="space-y-4 py-6">
          {(["title", "author", "subject", "keywords", "creator"] as const).map((field) => (
            <div key={field}>
              <label className="text-sm font-medium text-foreground capitalize">{field}</label>
              <Input value={meta[field]} onChange={(e) => setMeta((m) => ({ ...m, [field]: e.target.value }))} className="mt-1" />
            </div>
          ))}
          <Button onClick={handleProcess} size="lg" className="w-full">Save Metadata</Button>
        </div>
      )}
      {stage === "processing" && <ProcessingView progress={progress} message="Updating metadata..." />}
      {stage === "done" && result && <DownloadResult fileData={result} fileName={`metadata_${file?.name}`} onReset={handleReset} />}
      <FAQSection toolName="PDF Metadata Editor" />
      <RelatedToolsGrid currentToolHref="/pdf-metadata-editor" />
    </ToolPageLayout>
  );
};

export default PdfMetadataEditor;
