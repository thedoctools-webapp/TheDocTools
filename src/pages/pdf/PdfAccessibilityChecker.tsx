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
      checks.push({ label: "Document Title", status: doc.getTitle() ? "pass" : "fail", detail: doc.getTitle() || "Missing" });
      checks.push({ label: "Author", status: doc.getAuthor() ? "pass" : "warn", detail: doc.getAuthor() || "Not set" });
      checks.push({ label: "Pages", status: "pass", detail: `${doc.getPageCount()} pages` });
      checks.push({ label: "Language Tag", status: "warn", detail: "Cannot verify from client-side" });
      setResults(checks);
      toast.success("Check complete");
    } catch { toast.error("Failed"); }
    setProcessing(false);
  };

  const icon = (s: string) => s === "pass" ? "✅" : s === "warn" ? "⚠️" : "❌";

  return (
    <ToolPageLayout title="PDF Accessibility Checker" description="Check PDF for basic accessibility compliance" icon={ShieldCheck} colorClass="bg-tool-dev-hash">
      <div className="space-y-6 py-6">
        <FileUploadZone accept=".pdf" maxFiles={1} onFilesSelected={(f) => setFile(f[0])} label="Upload PDF" />
        {file && <Button onClick={handleProcess} disabled={processing}>{processing ? "Checking..." : "Check Accessibility"}</Button>}
        {results.length > 0 && (
          <div className="rounded-xl border bg-muted/30 p-4 space-y-3">
            {results.map((r, i) => (
              <div key={i} className="flex items-start gap-2">
                <span>{icon(r.status)}</span>
                <div><div className="font-medium text-sm">{r.label}</div><div className="text-xs text-muted-foreground">{r.detail}</div></div>
              </div>
            ))}
          </div>
        )}
      </div>
      <HowToUseSection steps={["Upload PDF", "Click Check", "Review results", "Fix issues"]} />
      <FAQSection toolName="PDF Accessibility Checker" />
      <RelatedToolsGrid currentToolHref="/pdf-accessibility-checker" />
    </ToolPageLayout>
  );
};
export default PdfAccessibilityChecker;
