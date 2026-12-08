import { useState, useRef } from "react";
import { FileSpreadsheet } from "lucide-react";
import * as XLSX from "xlsx";
import ToolPageLayout from "@/components/ToolPageLayout";
import ProcessingView from "@/components/ProcessingView";
import DownloadResultFile from "@/components/DownloadResultFile";
import RelatedToolsGrid from "@/components/RelatedToolsGrid";
import FAQSection from "@/components/FAQSection";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import { jsonForSpreadsheet, parseJsonLossless } from "@/tools/shared/jsonText";

type Stage = "input" | "processing" | "done";

const JsonToExcel = () => {
  const [stage, setStage] = useState<Stage>("input");
  const [progress, setProgress] = useState(0);
  const [resultBlob, setResultBlob] = useState<Blob | null>(null);
  const [jsonText, setJsonText] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  const processJson = async (text: string) => {
    setStage("processing"); setProgress(20);
    try {
      const parsed = jsonForSpreadsheet(parseJsonLossless(text));
      setProgress(50);
      const workbook = XLSX.utils.book_new();
      if (Array.isArray(parsed)) {
        const ws = XLSX.utils.json_to_sheet(parsed);
        XLSX.utils.book_append_sheet(workbook, ws, "Sheet1");
      } else if (typeof parsed === "object" && parsed !== null) {
        Object.entries(parsed).forEach(([key, val]) => {
          const ws = XLSX.utils.json_to_sheet(Array.isArray(val) ? val as object[] : [val as object]);
          XLSX.utils.book_append_sheet(workbook, ws, key.slice(0, 31));
        });
      }
      setProgress(80);
      const wbout = XLSX.write(workbook, { bookType: "xlsx", type: "array" });
      const blob = new Blob([wbout], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
      setResultBlob(blob);
      setProgress(100); setStage("done");
    } catch (err) { console.error(err); toast.error("Invalid JSON. Please check your input."); setStage("input"); }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0]; if (!f) return;
    const text = await f.text();
    setJsonText(text);
    processJson(text);
  };

  const handleReset = () => { setResultBlob(null); setJsonText(""); setStage("input"); };

  return (
    <ToolPageLayout title="JSON to Excel" description="Convert JSON data into Excel spreadsheets" icon={FileSpreadsheet} colorClass="bg-role-data">
      {stage === "input" && (
        <div className="space-y-4 py-6">
          <Textarea value={jsonText} onChange={(e) => setJsonText(e.target.value)} placeholder='Paste your JSON here, e.g. [{"name":"John","age":30}]' rows={10} className="font-mono text-sm" />
          <div className="flex flex-col gap-3 sm:flex-row">
            <Button onClick={() => processJson(jsonText)} size="lg" className="flex-1" disabled={!jsonText.trim()}>Convert to Excel</Button>
            <Button variant="outline" size="lg" onClick={() => fileRef.current?.click()}>Upload JSON File</Button>
            <input ref={fileRef} type="file" accept=".json" className="hidden" onChange={handleFileUpload} />
          </div>
        </div>
      )}
      {stage === "processing" && <ProcessingView progress={progress} message="Converting to Excel..." />}
      {stage === "done" && resultBlob && <DownloadResultFile blob={resultBlob} fileName="converted.xlsx" onReset={handleReset} />}
      <FAQSection toolName="JSON to Excel" />
      <RelatedToolsGrid currentToolHref="/json-to-excel" />
    </ToolPageLayout>
  );
};

export default JsonToExcel;
