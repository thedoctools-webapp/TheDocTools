import { useState } from "react";
import { Scissors } from "lucide-react";
import mammoth from "mammoth";
import { sanitizeDocumentHtml } from "@/lib/safeHtml";
import JSZip from "jszip";
import ToolPageLayout from "@/components/ToolPageLayout";
import FileUploadZone from "@/components/FileUploadZone";
import ProcessingView from "@/components/ProcessingView";
import DownloadResultFile from "@/components/DownloadResultFile";
import HowToUseSection from "@/components/HowToUseSection";
import FAQSection from "@/components/FAQSection";
import { toast } from "sonner";
import { decodeHtmlEntities, encodeHtmlEntities } from "@/tools/shared/htmlEntityCodec";

type Stage = "upload" | "processing" | "done";

const WordSplitter = () => {
  const [stage, setStage] = useState<Stage>("upload");
  const [progress, setProgress] = useState(0);
  const [resultBlob, setResultBlob] = useState<Blob | null>(null);
  const [fileName, setFileName] = useState("");

  const handleFiles = async (files: File[]) => {
    const f = files[0];
    setFileName(f.name);
    setStage("processing");
    setProgress(10);
    try {
      const arrayBuf = await f.arrayBuffer();
      const { value: rawHtml } = await mammoth.convertToHtml({ arrayBuffer: arrayBuf });
      // A Word file can carry script links; clean the HTML before it is shown or saved.
      const html = sanitizeDocumentHtml(rawHtml);
      setProgress(40);

      // Split by h1/h2 headings
      const sections: { title: string; content: string }[] = [];
      const parts = html.split(/(?=<h[12][^>]*>)/i);

      for (const part of parts) {
        if (!part.trim()) continue;
        const titleMatch = part.match(/<h[12][^>]*>(.*?)<\/h[12]>/i);
        // The heading comes from generated HTML, so its character names are decoded back to plain text here and escaped again where it is written out.
        const title = titleMatch ? decodeHtmlEntities(titleMatch[1].replace(/<[^>]+>/g, "")).trim() : `Section ${sections.length + 1}`;
        sections.push({ title, content: part });
      }

      if (sections.length <= 1) {
        // No headings found, split by paragraphs into chunks
        const paragraphs = html.split("</p>");
        const chunkSize = Math.ceil(paragraphs.length / 3);
        for (let i = 0; i < paragraphs.length; i += chunkSize) {
          sections.push({
            title: `Part ${Math.floor(i / chunkSize) + 1}`,
            content: paragraphs.slice(i, i + chunkSize).join("</p>") + "</p>"
          });
        }
      }

      setProgress(60);
      const zip = new JSZip();
      const baseName = f.name.replace(/\.docx$/i, "");
      sections.forEach((section, i) => {
        const htmlDoc = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${encodeHtmlEntities(section.title)}</title><style>body{font-family:Arial,sans-serif;line-height:1.6;padding:40px;max-width:800px;margin:0 auto}</style></head><body>${section.content}</body></html>`;
        zip.file(`${baseName}_${i + 1}_${section.title.substring(0, 30).replace(/[^\p{L}\p{M}\p{N}]/gu, "_")}.html`, htmlDoc);
      });

      setProgress(80);
      const zipBlob = await zip.generateAsync({ type: "blob" });
      setResultBlob(zipBlob);
      setProgress(100);
      setStage("done");
      toast.success(`Split into ${sections.length} sections`);
    } catch {
      toast.error("Splitting failed");
      setStage("upload");
    }
  };

  const handleReset = () => { setStage("upload"); setResultBlob(null); setProgress(0); };

  return (
    <ToolPageLayout title="Word Splitter" description="Split a Word document into sections by headings" icon={Scissors} colorClass="bg-role-document">
      {stage === "upload" && <FileUploadZone accept=".docx" onFilesSelected={handleFiles} label="Drop your DOCX file here" />}
      {stage === "processing" && <ProcessingView progress={progress} message="Splitting document..." />}
      {stage === "done" && resultBlob && <DownloadResultFile blob={resultBlob} fileName={fileName.replace(/\.docx$/i, "_split.zip")} onReset={handleReset} />}
      <HowToUseSection steps={["Upload a DOCX file", "Document is split by headings", "Download the ZIP with all sections"]} />
      <FAQSection />
    </ToolPageLayout>
  );
};

export default WordSplitter;
