import { useState } from "react";
import { Shuffle } from "lucide-react";
import ToolPageLayout from "@/components/ToolPageLayout";
import FileUploadZone from "@/components/FileUploadZone";
import DownloadResult from "@/components/DownloadResult";
import HowToUseSection from "@/components/HowToUseSection";
import FAQSection from "@/components/FAQSection";
import RelatedToolsGrid from "@/components/RelatedToolsGrid";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { PDFDocument } from "pdf-lib";

const PdfPageShuffle = () => {
  const [file, setFile] = useState<File | null>(null);
  const [result, setResult] = useState<Blob | null>(null);
  const [processing, setProcessing] = useState(false);

  const handleProcess = async () => {
    if (!file) return;
    setProcessing(true);
    try {
      const buf = await file.arrayBuffer();
      const src = await PDFDocument.load(buf, { ignoreEncryption: true });
      const indices = src.getPageIndices();
      for (let i = indices.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [indices[i], indices[j]] = [indices[j], indices[i]];
      }
      const newDoc = await PDFDocument.create();
      const pages = await newDoc.copyPages(src, indices);
      pages.forEach(p => newDoc.addPage(p));
      const bytes = await newDoc.save();
      setResult(new Blob([bytes], { type: "application/pdf" }));
      toast.success("Pages shuffled!");
    } catch { toast.error("Failed to shuffle pages"); }
    setProcessing(false);
  };

  return (
    <ToolPageLayout title="PDF Page Shuffle" description="Randomly shuffle the page order of a PDF" icon={Shuffle} colorClass="bg-tool-organize">
      <div className="space-y-6 py-6">
        <FileUploadZone accept={{ "application/pdf": [".pdf"] }} maxFiles={1} onFilesSelected={(f) => setFile(f[0])} label="Upload PDF" />
        {file && <Button onClick={handleProcess} disabled={processing}>{processing ? "Shuffling..." : "Shuffle Pages"}</Button>}
        {result && <DownloadResult blob={result} fileName="shuffled.pdf" />}
      </div>
      <HowToUseSection steps={["Upload a PDF", "Click Shuffle Pages", "Pages will be randomly reordered", "Download the shuffled PDF"]} />
      <FAQSection toolName="PDF Page Shuffle" />
      <RelatedToolsGrid currentToolHref="/pdf-page-shuffle" />
    </ToolPageLayout>
  );
};

export default PdfPageShuffle;
