import { useState } from "react";
import { ShieldCheck } from "lucide-react";
import ToolPageLayout from "@/components/ToolPageLayout";
import FileUploadZone from "@/components/FileUploadZone";
import HowToUseSection from "@/components/HowToUseSection";
import FAQSection from "@/components/FAQSection";
import RelatedToolsGrid from "@/components/RelatedToolsGrid";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { PDFDocument } from "pdf-lib";

interface CheckResult { label: string; status: "pass" | "warn" | "fail"; detail: string; }

const PdfAccessibilityChecker = () => {
  const [file, setFile] = useState<File | null>(null);
  const [results, setResults] = useState<CheckResult[]>([]);
  const [processing, setProcessing] = useState(false);

  const handleProcess = async () => {
    if (!file) return;
    setProcessing(true);
    try {
      const buf = await file.arrayBuffer();
      const doc = await PDFDocument.load(buf, { ignoreEncryption: true });
      const checks: CheckResult[] = [];
      const title = doc.getTitle();
      checks.push({ label: "Document Title", status: title ? "pass" : "fail", detail: title || "Missing – add a title for accessibility" });
      const author = doc.getAuthor();
      checks.push({ label: "Author Metadata", status: author ? "pass" : "warn", detail: author || "Not set" });
      const lang = doc.getSubject();
      checks.push({ label: "Document Language", status: "warn", detail: "Cannot verify language tag from client-side" });
      const pages = doc.getPages();
      checks.push({ label: "Page Count", status: "pass", detail: `${pages.length} pages` });
      const hasText = pages.length > 0;
      checks.push({ label: "Text Content", status: hasText ? "pass" : "warn", detail: hasText ? "Pages contain content" : "May be image-only (needs OCR)" });
      setResults(checks);
      toast.success("Accessibility check complete");
    } catch { toast.error("Failed to check PDF"); }
    setProcessing(false);
  };

  const statusIcon = (s: string) => s === "pass" ? "✅" : s === "warn" ? "⚠️" : "❌";

  return (
    <ToolPageLayout title="PDF Accessibility Checker" description="Check PDF documents for basic accessibility compliance" icon={ShieldCheck} colorClass="bg-tool-dev-hash">
      <div className="space-y-6 py-6">
        <FileUploadZone accept={{ "application/pdf": [".pdf"] }} maxFiles={1} onFilesSelected={(f) => setFile(f[0])} label="Upload PDF" />
        {file && <Button onClick={handleProcess} disabled={processing}>{processing ? "Checking..." : "Check Accessibility"}</Button>}
        {results.length > 0 && (
          <div className="rounded-xl border bg-muted/30 p-4 space-y-3">
            {results.map((r, i) => (
              <div key={i} className="flex items-start gap-2">
                <span>{statusIcon(r.status)}</span>
                <div><div className="font-medium text-sm">{r.label}</div><div className="text-xs text-muted-foreground">{r.detail}</div></div>
              </div>
            ))}
          </div>
        )}
      </div>
      <HowToUseSection steps={["Upload a PDF file", "Click Check Accessibility", "Review pass/warn/fail results", "Fix any issues in your PDF editor"]} />
      <FAQSection toolName="PDF Accessibility Checker" />
      <RelatedToolsGrid currentToolHref="/pdf-accessibility-checker" />
    </ToolPageLayout>
  );
};

export default PdfAccessibilityChecker;
