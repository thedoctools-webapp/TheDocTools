import { useState } from "react";
import { Type } from "lucide-react";
import ToolPageLayout from "@/components/ToolPageLayout";
import FileUploadZone from "@/components/FileUploadZone";
import HowToUseSection from "@/components/HowToUseSection";
import FAQSection from "@/components/FAQSection";
import RelatedToolsGrid from "@/components/RelatedToolsGrid";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";

const PdfFontExtractor = () => {
  const [file, setFile] = useState<File | null>(null);
  const [fonts, setFonts] = useState<string[]>([]);
  const [processing, setProcessing] = useState(false);

  const handleProcess = async () => {
    if (!file) return;
    setProcessing(true);
    try {
      const pdfjs = await import("pdfjs-dist");
      pdfjs.GlobalWorkerOptions.workerSrc = `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js`;
      const buf = await file.arrayBuffer();
      const doc = await pdfjs.getDocument({ data: buf }).promise;
      const fontSet = new Set<string>();
      for (let i = 1; i <= doc.numPages; i++) {
        const page = await doc.getPage(i);
        const ops = await page.getOperatorList();
        const styles = (page as any).commonObjs?._objs || {};
        const content = await page.getTextContent();
        content.items.forEach((item: any) => {
          if (item.fontName) fontSet.add(item.fontName);
        });
      }
      setFonts(Array.from(fontSet).sort());
      if (fontSet.size === 0) toast.info("No fonts detected");
      else toast.success(`Found ${fontSet.size} fonts`);
    } catch { toast.error("Failed to extract fonts"); }
    setProcessing(false);
  };

  return (
    <ToolPageLayout title="PDF Font Extractor" description="Extract all font names used in a PDF" icon={Type} colorClass="bg-tool-dev-text">
      <div className="space-y-6 py-6">
        <FileUploadZone accept={{ "application/pdf": [".pdf"] }} maxFiles={1} onFilesSelected={(f) => setFile(f[0])} label="Upload PDF" />
        {file && <Button onClick={handleProcess} disabled={processing}>{processing ? "Extracting..." : "Extract Fonts"}</Button>}
        {fonts.length > 0 && (
          <div className="rounded-xl border bg-muted/30 p-4">
            <h3 className="font-semibold mb-2">Fonts Found ({fonts.length})</h3>
            <ul className="space-y-1 font-mono text-sm">{fonts.map(f => <li key={f}>{f}</li>)}</ul>
          </div>
        )}
      </div>
      <HowToUseSection steps={["Upload a PDF file", "Click Extract Fonts", "View all font names used in the document", "Copy font names for your reference"]} />
      <FAQSection toolName="PDF Font Extractor" />
      <RelatedToolsGrid currentToolHref="/pdf-font-extractor" />
    </ToolPageLayout>
  );
};

export default PdfFontExtractor;
