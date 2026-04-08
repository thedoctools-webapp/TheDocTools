import { useState } from "react";
import { Layers } from "lucide-react";
import ToolPageLayout from "@/components/ToolPageLayout";
import FileUploadZone from "@/components/FileUploadZone";
import HowToUseSection from "@/components/HowToUseSection";
import FAQSection from "@/components/FAQSection";
import RelatedToolsGrid from "@/components/RelatedToolsGrid";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { PDFDocument } from "pdf-lib";

const PdfStructureViewer = () => {
  const [file, setFile] = useState<File | null>(null);
  const [info, setInfo] = useState<Record<string, string> | null>(null);
  const [processing, setProcessing] = useState(false);

  const handleProcess = async () => {
    if (!file) return;
    setProcessing(true);
    try {
      const buf = await file.arrayBuffer();
      const doc = await PDFDocument.load(buf, { ignoreEncryption: true });
      const pages = doc.getPages();
      const data: Record<string, string> = {
        "File Name": file.name,
        "File Size": `${(file.size / 1024).toFixed(1)} KB`,
        "Page Count": String(pages.length),
        "Title": doc.getTitle() || "N/A",
        "Author": doc.getAuthor() || "N/A",
        "Subject": doc.getSubject() || "N/A",
        "Creator": doc.getCreator() || "N/A",
        "Producer": doc.getProducer() || "N/A",
        "Creation Date": doc.getCreationDate()?.toISOString() || "N/A",
        "Modification Date": doc.getModificationDate()?.toISOString() || "N/A",
      };
      pages.forEach((p, i) => {
        const { width, height } = p.getSize();
        data[`Page ${i + 1} Size`] = `${width.toFixed(0)} × ${height.toFixed(0)} pt`;
      });
      setInfo(data);
      toast.success("Structure loaded");
    } catch { toast.error("Failed to load PDF structure"); }
    setProcessing(false);
  };

  return (
    <ToolPageLayout title="PDF Structure Viewer" description="View internal structure and metadata of PDF files" icon={Layers} colorClass="bg-tool-metadata">
      <div className="space-y-6 py-6">
        <FileUploadZone accept={{ "application/pdf": [".pdf"] }} maxFiles={1} onFilesSelected={(f) => setFile(f[0])} label="Upload PDF" />
        {file && <Button onClick={handleProcess} disabled={processing}>{processing ? "Loading..." : "View Structure"}</Button>}
        {info && (
          <div className="rounded-xl border bg-muted/30 p-4">
            <table className="w-full text-sm"><tbody>
              {Object.entries(info).map(([k, v]) => (
                <tr key={k} className="border-b border-border/50 last:border-0">
                  <td className="py-1.5 font-medium text-muted-foreground pr-4">{k}</td>
                  <td className="py-1.5 font-mono">{v}</td>
                </tr>
              ))}
            </tbody></table>
          </div>
        )}
      </div>
      <HowToUseSection steps={["Upload a PDF file", "Click View Structure", "Explore metadata and page dimensions", "Use info for debugging or documentation"]} />
      <FAQSection toolName="PDF Structure Viewer" />
      <RelatedToolsGrid currentToolHref="/pdf-structure-viewer" />
    </ToolPageLayout>
  );
};

export default PdfStructureViewer;
