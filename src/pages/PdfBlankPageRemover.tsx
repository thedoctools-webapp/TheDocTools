import { useState, useCallback, useRef } from "react";
import { FileX, Download } from "lucide-react";
import { PDFDocument } from "pdf-lib";
import * as pdfjsLib from "pdfjs-dist";
import { saveAs } from "file-saver";
import ToolPageLayout from "@/components/ToolPageLayout";
import FileUploadZone from "@/components/FileUploadZone";
import HowToUseSection from "@/components/HowToUseSection";
import FAQSection from "@/components/FAQSection";
import RelatedToolsGrid from "@/components/RelatedToolsGrid";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { toast } from "sonner";
import { useToolRun } from "@/hooks/useToolRun";

pdfjsLib.GlobalWorkerOptions.workerSrc = `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js`;

const PdfBlankPageRemover = () => {
  const { run } = useToolRun("pdf-blank-page-remover");
  const [file, setFile] = useState<File | null>(null);
  const [results, setResults] = useState<{total: number; blank: number[]; kept: number} | null>(null);
  const [processing, setProcessing] = useState(false);
  const resultBlobRef = useRef<Blob | null>(null);

  const handleFile = useCallback(async (files: File[]) => {
    const f = files[0];
    if (!f) return;
    setFile(f);
    setProcessing(true);
    const out = await run(async () => {
      const bytes = new Uint8Array(await f.arrayBuffer());
      const pdf = await pdfjsLib.getDocument({ data: bytes }).promise;
      const blank: number[] = [];
      for (let i = 1; i <= pdf.numPages; i++) {
        const page = await pdf.getPage(i);
        const content = await page.getTextContent();
        const textLen = content.items.reduce((sum: number, item: any) => sum + (item.str?.trim().length || 0), 0);
        const ops = await page.getOperatorList();
        const hasImages = ops.fnArray.includes(pdfjsLib.OPS.paintImageXObject);
        if (textLen < 3 && !hasImages) blank.push(i);
      }
      const pdfDoc = await PDFDocument.load(bytes);
      const pagesToRemove = blank.map(p => p - 1).sort((a, b) => b - a);
      pagesToRemove.forEach(i => pdfDoc.removePage(i));
      const resultBytes = await pdfDoc.save();
      return { blob: new Blob([resultBytes.buffer as ArrayBuffer], { type: "application/pdf" }), total: pdf.numPages, blank };
    }, { bytesIn: f.size, errorToast: "Failed to process PDF" });

    if (out) {
      resultBlobRef.current = out.blob;
      setResults({ total: out.total, blank: out.blank, kept: out.total - out.blank.length });
      toast.success(`Found ${out.blank.length} blank page(s)!`);
    }
    setProcessing(false);
  }, [run]);

  return (
    <ToolPageLayout title="PDF Blank Page Remover" description="Detect and remove blank or near-empty pages from PDFs" icon={FileX} colorClass="bg-tool-remove">
      <div className="mx-auto max-w-4xl space-y-8">
        {!file ? (
          <FileUploadZone accept=".pdf" onFilesSelected={handleFile} label="Drop your PDF here" />
        ) : processing ? (
          <Card className="border-border/50"><CardContent className="p-8 text-center"><p className="text-muted-foreground">Analyzing pages...</p></CardContent></Card>
        ) : results ? (
          <div className="space-y-4">
            <Card className="border-border/50 bg-card/50">
              <CardContent className="p-6 space-y-2">
                <p className="text-sm">Total pages: <strong>{results.total}</strong></p>
                <p className="text-sm">Blank pages found: <strong className="text-destructive">{results.blank.length}</strong> {results.blank.length > 0 && `(pages: ${results.blank.join(", ")})`}</p>
                <p className="text-sm">Pages kept: <strong className="text-primary">{results.kept}</strong></p>
              </CardContent>
            </Card>
            <div className="flex gap-2 justify-center">
              <Button variant="outline" onClick={() => { setFile(null); setResults(null); }}>Try Another</Button>
              {results.blank.length > 0 && (
                <Button onClick={() => { if (resultBlobRef.current) saveAs(resultBlobRef.current, file!.name.replace(".pdf", "-cleaned.pdf")); }}>
                  <Download className="mr-2 h-4 w-4" />Download Cleaned PDF
                </Button>
              )}
            </div>
          </div>
        ) : null}
        <HowToUseSection steps={["Upload a PDF file", "Tool detects blank pages automatically", "Download the cleaned PDF"]} />
        <FAQSection toolName="PDF Blank Page Remover" />
        <RelatedToolsGrid currentToolHref="/pdf-blank-page-remover" />
      </div>
    </ToolPageLayout>
  );
};

export default PdfBlankPageRemover;
