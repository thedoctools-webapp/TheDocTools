import { htmlToPlainText } from "@/lib/safeHtml";
import { useState } from "react";
import { Globe } from "lucide-react";
import { jsPDF } from "jspdf";
import ToolPageShell from "@/components/ToolPageShell";
import ProcessingView from "@/components/ProcessingView";
import DownloadResult from "@/components/DownloadResult";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { useToolRun } from "@/hooks/useToolRun";

type Stage = "input" | "processing" | "done";

const HtmlToPdf = () => {
  const { run } = useToolRun("html-to-pdf");
  const [stage, setStage] = useState<Stage>("input");
  const [htmlContent, setHtmlContent] = useState("<h1>Hello World</h1>\n<p>This is a sample HTML document.</p>");
  const [title, setTitle] = useState("document");
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState<Uint8Array | null>(null);

  const handleConvert = async () => {
    if (!htmlContent.trim()) return;
    setStage("processing");
    setProgress(20);
    const out = await run(async () => {
      // Read in an inert document so pasted HTML cannot run scripts or request images.
      const text = htmlToPlainText(htmlContent);
      setProgress(50);
      const doc = new jsPDF({ unit: "pt", format: "a4" });
      const pageWidth = doc.internal.pageSize.getWidth();
      const margin = 40;
      const maxWidth = pageWidth - margin * 2;
      const fontSize = 11;
      doc.setFontSize(fontSize);
      const lines = doc.splitTextToSize(text, maxWidth);
      const lineHeight = fontSize * 1.5;
      const pageHeight = doc.internal.pageSize.getHeight();
      let y = margin + fontSize;
      for (let i = 0; i < lines.length; i++) {
        if (y + lineHeight > pageHeight - margin) {
          doc.addPage();
          y = margin + fontSize;
        }
        doc.text(lines[i], margin, y);
        y += lineHeight;
      }
      setProgress(90);
      return new Uint8Array(doc.output("arraybuffer"));
    }, { bytesIn: htmlContent.length, errorToast: "Failed to convert HTML" });
    if (out) { setResult(out); setProgress(100); setStage("done"); }
    else { setStage("input"); }
  };

  const handleReset = () => {
    setResult(null); setStage("input"); setProgress(0);
  };

  return (
    <ToolPageShell title="HTML to PDF" description="Convert HTML content to PDF documents" icon={Globe} colorClass="bg-role-document">
      {stage === "input" && (
        <div className="space-y-6">
          <div className="rounded-xl border bg-card p-6 space-y-4">
            <div className="space-y-2">
              <Label>Document Title</Label>
              <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="document" />
            </div>
            <div className="space-y-2">
              <Label>HTML Content</Label>
              <Textarea
                value={htmlContent}
                onChange={(e) => setHtmlContent(e.target.value)}
                placeholder="Paste your HTML content here..."
                rows={12}
                className="font-mono text-sm"
              />
            </div>
          </div>
          <div className="flex justify-center">
            <Button onClick={handleConvert} size="lg" disabled={!htmlContent.trim()}>Convert to PDF</Button>
          </div>
        </div>
      )}
      {stage === "processing" && <ProcessingView progress={progress} message="Converting HTML to PDF..." />}
      {stage === "done" && result && <DownloadResult fileData={result} fileName={`${title || "document"}.pdf`} onReset={handleReset} />}
    </ToolPageShell>
  );
};

export default HtmlToPdf;
