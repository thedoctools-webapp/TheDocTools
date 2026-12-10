import { useState } from "react";
import { Table, Download, RotateCcw } from "lucide-react";
import { loadPdfJs } from "@/tools/shared/pdfText";
import ToolPageShell from "@/components/ToolPageShell";
import FileUploadZone from "@/components/FileUploadZone";
import ProcessingView from "@/components/ProcessingView";
import { Button } from "@/components/ui/button";
import { saveAs } from "file-saver";
import { toast } from "sonner";
import { useToolRun } from "@/hooks/useToolRun";
import { csvCell } from "@/tools/shared/csv";
import { useHeavyTaskWorker } from "@/hooks/useHeavyTaskWorker";
type Stage = "upload" | "processing" | "done";

const PdfToExcel = () => {
  const { run } = useToolRun("pdf-to-excel");
  const { run: runWorker } = useHeavyTaskWorker();
  const [file, setFile] = useState<File | null>(null);
  const [stage, setStage] = useState<Stage>("upload");
  const [progress, setProgress] = useState(0);
  const [extractedData, setExtractedData] = useState<string[][]>([]);

  const handleFileSelected = async (files: File[]) => {
    const f = files[0];
    if (!f) return;
    setFile(f);
    setStage("processing");
    setProgress(10);

    const out = await run(async () => {
      const bytes = new Uint8Array(await f.arrayBuffer());
      const pdfjsLib = await loadPdfJs();
      const pdf = await pdfjsLib.getDocument({ data: bytes }).promise;
      const allRows: string[][] = [];

      for (let i = 1; i <= pdf.numPages; i++) {
        const page = await pdf.getPage(i);
        const content = await page.getTextContent();
        const items = content.items as any[];
        const yGroups: Map<number, string[]> = new Map();

        items.forEach((item) => {
          const y = Math.round(item.transform[5]);
          if (!yGroups.has(y)) yGroups.set(y, []);
          yGroups.get(y)!.push(item.str);
        });

        const sortedYs = Array.from(yGroups.keys()).sort((a, b) => b - a);
        sortedYs.forEach((y) => {
          const row = yGroups.get(y)!.filter((t) => t.trim());
          if (row.length > 0) allRows.push(row);
        });

        if (i < pdf.numPages) allRows.push([`--- Page ${i + 1} ---`]);
        setProgress(10 + Math.round((i / pdf.numPages) * 85));
      }
      setProgress(100);
      return allRows;
    }, { bytesIn: f.size, errorToast: "Failed to extract data from this PDF. It may be corrupted or encrypted." });

    if (out) {
      setExtractedData(out);
      setStage("done");
    } else {
      setStage("upload");
    }
  };

  const downloadCsv = () => {
    // Text from a received PDF goes through the formula-safe writer, so a cell such as =cmd is never run by a spreadsheet.
    const csv = "\uFEFF" + extractedData.map((row) => row.map(csvCell).join(",")).join("\r\n") + "\r\n";
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    saveAs(blob, `${file?.name?.replace(".pdf", "") || "data"}.csv`);
  };

  const downloadXlsx = async () => {
    const xlsxData = await runWorker<Uint8Array>({
      op: "xlsxWriteAoa",
      payload: extractedData,
      options: { sheetName: "PDF Data" },
    });
    const blob = new Blob([xlsxData.buffer as ArrayBuffer], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
    saveAs(blob, `${file?.name?.replace(".pdf", "") || "data"}.xlsx`);
  };

  const handleReset = () => { setFile(null); setExtractedData([]); setStage("upload"); };

  return (
    <ToolPageShell title="PDF to Excel" description="Convert PDF tables to spreadsheets" icon={Table} colorClass="bg-role-document">
      {stage === "upload" && (
        <FileUploadZone accept=".pdf" onFilesSelected={handleFileSelected} label="Drop your PDF file here" sublabel="We'll extract tabular data into a spreadsheet" />
      )}
      {stage === "processing" && <ProcessingView progress={progress} message="Extracting data from PDF..." />}
      {stage === "done" && (
        <div className="space-y-6">
          <div className="rounded-xl border bg-card p-4">
            <p className="text-sm text-muted-foreground mb-3">{extractedData.length} rows extracted{extractedData.length > 20 ? ". The first 20 are shown here; the download holds all of them." : ""}</p>
            <div className="max-h-64 overflow-auto rounded border bg-muted/50">
              <table className="w-full text-xs">
                <tbody>
                  {extractedData.slice(0, 20).map((row, i) => (
                    <tr key={i} className="border-b border-border">
                      {row.map((cell, j) => (
                        <td key={j} className="px-2 py-1 text-foreground">{cell}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
              {extractedData.length > 20 && <p className="text-center text-xs text-muted-foreground py-2">...and {extractedData.length - 20} more rows</p>}
            </div>
          </div>
          <div className="flex justify-center gap-3">
            <Button onClick={downloadXlsx} size="lg" className="gap-2"><Download className="h-4 w-4" /> Download .XLSX</Button>
            <Button onClick={downloadCsv} variant="outline" size="lg" className="gap-2"><Download className="h-4 w-4" /> Download .CSV</Button>
            <Button onClick={handleReset} variant="outline" size="lg" className="gap-2"><RotateCcw className="h-4 w-4" /> Process another</Button>
          </div>
        </div>
      )}
    </ToolPageShell>
  );
};

export default PdfToExcel;
