import { useState } from "react";
import { FileOutput } from "lucide-react";
import mammoth from "mammoth";
import { sanitizeDocumentHtml } from "@/lib/safeHtml";
import ToolPageLayout from "@/components/ToolPageLayout";
import FileUploadZone from "@/components/FileUploadZone";
import ProcessingView from "@/components/ProcessingView";
import DownloadResultFile from "@/components/DownloadResultFile";
import HowToUseSection from "@/components/HowToUseSection";
import FAQSection from "@/components/FAQSection";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";

type Stage = "upload" | "options" | "processing" | "done";

interface Section { title: string; content: string; selected: boolean; }

const WordPageExtractor = () => {
  const [file, setFile] = useState<File | null>(null);
  const [stage, setStage] = useState<Stage>("upload");
  const [progress, setProgress] = useState(0);
  const [resultBlob, setResultBlob] = useState<Blob | null>(null);
  const [sections, setSections] = useState<Section[]>([]);

  const handleFileSelected = async (files: File[]) => {
    const f = files[0];
    setFile(f);
    try {
      const arrayBuf = await f.arrayBuffer();
      const { value: rawHtml } = await mammoth.convertToHtml({ arrayBuffer: arrayBuf });
      // A Word file can carry script links; clean the HTML before it is shown or saved.
      const html = sanitizeDocumentHtml(rawHtml);
      const parts = html.split(/(?=<h[123][^>]*>)/i);
      const secs: Section[] = parts.filter(p => p.trim()).map((part, i) => {
        const titleMatch = part.match(/<h[123][^>]*>(.*?)<\/h[123]>/i);
        return {
          title: titleMatch ? titleMatch[1].replace(/<[^>]+>/g, "").trim() : `Section ${i + 1}`,
          content: part,
          selected: true,
        };
      });
      if (secs.length === 0) secs.push({ title: "Full Document", content: html, selected: true });
      setSections(secs);
      setStage("options");
    } catch {
      toast.error("Could not parse document");
    }
  };

  const toggleSection = (idx: number) => {
    setSections(prev => prev.map((s, i) => i === idx ? { ...s, selected: !s.selected } : s));
  };

  const handleProcess = async () => {
    const selected = sections.filter(s => s.selected);
    if (selected.length === 0) { toast.error("Select at least one section"); return; }
    setStage("processing"); setProgress(30);
    const combinedHtml = selected.map(s => s.content).join("\n");
    const htmlDoc = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>Extracted</title><style>body{font-family:Arial,sans-serif;line-height:1.6;padding:40px;max-width:800px;margin:0 auto}</style></head><body>${combinedHtml}</body></html>`;
    setProgress(70);
    const blob = new Blob([htmlDoc], { type: "text/html" });
    setResultBlob(blob);
    setProgress(100);
    setStage("done");
  };

  const handleReset = () => { setFile(null); setStage("upload"); setResultBlob(null); setProgress(0); setSections([]); };

  return (
    <ToolPageLayout title="Word Page Extractor" description="Extract specific sections from a Word document" icon={FileOutput} colorClass="bg-role-document">
      {stage === "upload" && <FileUploadZone accept=".docx" onFilesSelected={handleFileSelected} label="Drop your DOCX file here" />}
      {stage === "options" && (
        <div className="space-y-6">
          <div className="rounded-xl border bg-card p-6 space-y-3">
            <p className="text-sm text-muted-foreground"><strong className="text-foreground">{file?.name}</strong> — {sections.length} sections</p>
            {sections.map((sec, idx) => (
              <div key={idx} className="flex items-center gap-2">
                <Checkbox checked={sec.selected} onCheckedChange={() => toggleSection(idx)} />
                <Label className="text-sm">{sec.title}</Label>
              </div>
            ))}
          </div>
          <div className="flex justify-center"><Button onClick={handleProcess} size="lg">Extract Selected</Button></div>
        </div>
      )}
      {stage === "processing" && <ProcessingView progress={progress} message="Extracting sections..." />}
      {stage === "done" && resultBlob && <DownloadResultFile blob={resultBlob} fileName={file?.name.replace(/\.docx$/i, "_extracted.html") || "extracted.html"} onReset={handleReset} />}
      <HowToUseSection steps={["Upload a DOCX file", "Select sections to extract", "Click Extract Selected", "Download the extracted content"]} />
      <FAQSection />
    </ToolPageLayout>
  );
};

export default WordPageExtractor;
