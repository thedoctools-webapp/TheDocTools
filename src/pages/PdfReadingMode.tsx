import { BookOpen } from "lucide-react";
import { useState, useCallback, useRef, useEffect } from "react";
import ToolPageLayout from "@/components/ToolPageLayout";
import FileUploadZone from "@/components/FileUploadZone";
import HowToUseSection from "@/components/HowToUseSection";
import FAQSection from "@/components/FAQSection";
import RelatedToolsGrid from "@/components/RelatedToolsGrid";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import * as pdfjsLib from "pdfjs-dist";
import { useToolRun } from "@/hooks/useToolRun";

pdfjsLib.GlobalWorkerOptions.workerSrc = `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js`;

const PdfReadingMode = () => {
  const { run } = useToolRun("pdf-reading-mode");
  const [file, setFile] = useState<File | null>(null);
  const [text, setText] = useState("");
  const [pageNum, setPageNum] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const pdfRef = useRef<any>(null);

  const extractPage = useCallback(async (num: number) => {
    if (!pdfRef.current) return;
    const page = await pdfRef.current.getPage(num);
    const content = await page.getTextContent();
    const t = content.items.map((item: any) => item.str).join(" ");
    setText(t || "(No readable text found on this page)");
  }, []);

  const handleFile = useCallback(async (files: File[]) => {
    const f = files[0];
    if (!f) return;
    setFile(f);
    await run(async () => {
      const bytes = new Uint8Array(await f.arrayBuffer());
      const pdf = await pdfjsLib.getDocument({ data: bytes }).promise;
      pdfRef.current = pdf;
      setTotalPages(pdf.numPages);
      setPageNum(1);
      await extractPage(1);
    }, { bytesIn: f.size, errorToast: "Failed to open this PDF." });
  }, [extractPage, run]);

  useEffect(() => { if (pdfRef.current) extractPage(pageNum); }, [pageNum, extractPage]);

  return (
    <ToolPageLayout title="PDF Reading Mode" description="Distraction-free reading view for PDF documents" icon={BookOpen} colorClass="bg-tool-dev-json">
      <div className="mx-auto max-w-3xl space-y-8">
        {!file ? (
          <FileUploadZone accept=".pdf" onFilesSelected={handleFile} label="Drop your PDF here" />
        ) : (
          <div className="space-y-4">
            <div className="flex items-center gap-2 justify-center">
              <Button variant="outline" size="sm" disabled={pageNum <= 1} onClick={() => setPageNum(p => p - 1)}>← Prev</Button>
              <span className="text-sm text-muted-foreground">Page {pageNum} of {totalPages}</span>
              <Button variant="outline" size="sm" disabled={pageNum >= totalPages} onClick={() => setPageNum(p => p + 1)}>Next →</Button>
            </div>
            <Card className="border-border/50 bg-card/50">
              <CardContent className="p-8 prose prose-sm dark:prose-invert max-w-none">
                <p className="leading-relaxed text-foreground whitespace-pre-wrap">{text}</p>
              </CardContent>
            </Card>
            <div className="flex justify-center">
              <Button variant="outline" onClick={() => { setFile(null); pdfRef.current = null; setText(""); }}>Choose Another PDF</Button>
            </div>
          </div>
        )}
        <HowToUseSection steps={["Upload a PDF file", "Read in a clean distraction-free view", "Navigate between pages"]} />
        <FAQSection toolName="PDF Reading Mode" />
        <RelatedToolsGrid currentToolHref="/pdf-reading-mode" />
      </div>
    </ToolPageLayout>
  );
};

export default PdfReadingMode;
