import { useState, useCallback } from "react";
import { FileCheck, Upload } from "lucide-react";
import ToolPageLayout from "@/components/ToolPageLayout";
import FileUploadZone from "@/components/FileUploadZone";
import HowToUseSection from "@/components/HowToUseSection";
import FAQSection from "@/components/FAQSection";
import RelatedToolsGrid from "@/components/RelatedToolsGrid";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { toast } from "sonner";

const FileIntegrityChecker = () => {
  const [result, setResult] = useState<{name: string; size: number; sha256: string} | null>(null);

  const handleFile = useCallback(async (files: File[]) => {
    const f = files[0];
    if (!f) return;
    const buffer = await f.arrayBuffer();
    const hash = Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", buffer)))
      .map(b => b.toString(16).padStart(2, "0")).join("");
    setResult({ name: f.name, size: f.size, sha256: hash });
    toast.success("Checksum computed!");
  }, []);

  return (
    <ToolPageLayout title="File Integrity Checker" description="Compute SHA-256 hash of any file to verify integrity" icon={FileCheck} colorClass="bg-tool-dev-hash">
      <div className="mx-auto max-w-4xl space-y-8">
        <FileUploadZone accept="*/*" onFilesSelected={handleFile} label="Drop any file to compute checksum" />
        {result && (
          <Card className="border-border/50 bg-card/50">
            <CardContent className="p-6 space-y-3 font-mono text-sm">
              <div><span className="text-muted-foreground">File:</span> {result.name}</div>
              <div><span className="text-muted-foreground">Size:</span> {(result.size / 1024).toFixed(2)} KB</div>
              <div className="break-all"><span className="text-muted-foreground">SHA-256:</span> {result.sha256}</div>
              <Button size="sm" variant="outline" onClick={() => { navigator.clipboard.writeText(result.sha256); toast.success("Copied!"); }}>Copy Hash</Button>
            </CardContent>
          </Card>
        )}
        <HowToUseSection steps={["Upload any file", "View SHA-256 checksum", "Compare with known hash to verify integrity"]} />
        <FAQSection toolName="File Integrity Checker" />
        <RelatedToolsGrid currentToolHref="/file-integrity-checker" />
      </div>
    </ToolPageLayout>
  );
};

export default FileIntegrityChecker;
