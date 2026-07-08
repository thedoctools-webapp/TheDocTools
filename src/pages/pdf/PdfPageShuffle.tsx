import { useState } from "react";
import { Shuffle } from "lucide-react";
import ToolPageLayout from "@/components/ToolPageLayout";
import FileUploadZone from "@/components/FileUploadZone";
import HowToUseSection from "@/components/HowToUseSection";
import FAQSection from "@/components/FAQSection";
import RelatedToolsGrid from "@/components/RelatedToolsGrid";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { PDFDocument } from "pdf-lib";
import { saveAs } from "file-saver";

const PdfPageShuffle = () => {
  const [file, setFile] = useState<File | null>(null);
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
      saveAs(new Blob([bytes as unknown as ArrayBuffer], { type: "application/pdf" }), "shuffled.pdf");
      toast.success("Pages shuffled!");
    } catch { toast.error("Failed"); }
    setProcessing(false);
  };

  return (
    <ToolPageLayout title="PDF Page Shuffle" description="Randomly shuffle PDF page order" icon={Shuffle} colorClass="bg-role-document">
      <div className="space-y-6 py-6">
        <FileUploadZone accept=".pdf" maxFiles={1} onFilesSelected={(f) => setFile(f[0])} label="Upload PDF" />
        {file && <Button onClick={handleProcess} disabled={processing}>{processing ? "Shuffling..." : "Shuffle Pages"}</Button>}
      </div>
      <HowToUseSection steps={["Upload PDF", "Click Shuffle", "Pages are reordered randomly", "Download result"]} />
      <FAQSection toolName="PDF Page Shuffle" />
      <RelatedToolsGrid currentToolHref="/pdf-page-shuffle" />
    </ToolPageLayout>
  );
};
export default PdfPageShuffle;
