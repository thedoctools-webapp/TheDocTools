import { useState } from "react";
import { Link as LinkIcon } from "lucide-react";
import ToolPageLayout from "@/components/ToolPageLayout";
import FileUploadZone from "@/components/FileUploadZone";
import HowToUseSection from "@/components/HowToUseSection";
import FAQSection from "@/components/FAQSection";
import RelatedToolsGrid from "@/components/RelatedToolsGrid";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";

const PdfLinkExtractor = () => {
  const [file, setFile] = useState<File | null>(null);
  const [links, setLinks] = useState<string[]>([]);
  const [processing, setProcessing] = useState(false);

  const handleProcess = async () => {
    if (!file) return;
    setProcessing(true);
    try {
      const pdfjs = await import("pdfjs-dist");
      pdfjs.GlobalWorkerOptions.workerSrc = `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js`;
      const buf = await file.arrayBuffer();
      const doc = await pdfjs.getDocument({ data: buf }).promise;
      const linkSet = new Set<string>();
      for (let i = 1; i <= doc.numPages; i++) {
        const page = await doc.getPage(i);
        const annots = await page.getAnnotations();
        annots.forEach((a: any) => { if (a.url) linkSet.add(a.url); });
      }
      setLinks(Array.from(linkSet));
      toast.success(`Found ${linkSet.size} links`);
    } catch { toast.error("Failed to extract links"); }
    setProcessing(false);
  };

  return (
    <ToolPageLayout title="PDF Link Extractor" description="Extract all hyperlinks from a PDF" icon={LinkIcon} colorClass="bg-tool-dev-web">
      <div className="space-y-6 py-6">
        <FileUploadZone accept=".pdf" maxFiles={1} onFilesSelected={(f) => setFile(f[0])} label="Upload PDF" />
        {file && <Button onClick={handleProcess} disabled={processing}>{processing ? "Extracting..." : "Extract Links"}</Button>}
        {links.length > 0 && (
          <div className="rounded-xl border bg-muted/30 p-4">
            <h3 className="font-semibold mb-2">Links ({links.length})</h3>
            <ul className="space-y-1 text-sm">{links.map((l, i) => <li key={i}><a href={l} target="_blank" rel="noopener" className="text-primary hover:underline break-all">{l}</a></li>)}</ul>
          </div>
        )}
      </div>
      <HowToUseSection steps={["Upload a PDF", "Click Extract Links", "View all hyperlinks", "Click to open"]} />
      <FAQSection toolName="PDF Link Extractor" />
      <RelatedToolsGrid currentToolHref="/pdf-link-extractor" />
    </ToolPageLayout>
  );
};
export default PdfLinkExtractor;
