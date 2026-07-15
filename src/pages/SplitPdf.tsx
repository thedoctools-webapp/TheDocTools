import { useState, useCallback } from "react";
import { Scissors } from "lucide-react";
import { PDFDocument } from "pdf-lib";
import ToolPageShell from "@/components/ToolPageShell";
import FileUploadZone from "@/components/FileUploadZone";
import PdfThumbnailGrid from "@/components/PdfThumbnailGrid";
import ProcessingView from "@/components/ProcessingView";
import DownloadZipResult from "@/components/DownloadZipResult";
import DownloadResult from "@/components/DownloadResult";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { useToolRun } from "@/hooks/useToolRun";
import { useEngineTool } from "@/hooks/useEngineTool";
import { useEngineToolEligibility } from "@/lib/execution/rollout";
import { useQuota } from "@/hooks/useQuota";
import QuotaChip from "@/components/execution/QuotaChip";

const TOOL_SLUG = "pdf-split";
type SplitMode = "all" | "range" | "every" | "select";
type Stage = "upload" | "options" | "processing" | "done";

const SplitPdf = () => {
  const { run } = useToolRun("split-pdf");
  const engine = useEngineTool();
  const eligibility = useEngineToolEligibility(TOOL_SLUG);
  const quota = useQuota(TOOL_SLUG);

  const [file, setFile] = useState<File | null>(null);
  const [pageCount, setPageCount] = useState(0);
  const [stage, setStage] = useState<Stage>("upload");
  const [splitMode, setSplitMode] = useState<SplitMode>("all");
  const [rangeInput, setRangeInput] = useState("");
  const [everyN, setEveryN] = useState(1);
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [progress, setProgress] = useState(0);
  const [resultFiles, setResultFiles] = useState<{ name: string; data: Uint8Array }[]>([]);

  const handleFileSelected = async (files: File[]) => {
    const f = files[0];
    if (!f) return;
    setFile(f);
    try {
      const bytes = new Uint8Array(await f.arrayBuffer());
      const doc = await PDFDocument.load(bytes);
      setPageCount(doc.getPageCount());
      setStage("options");
    } catch { toast.error("Failed to load this PDF."); }
  };

  const togglePage = (i: number) => {
    setSelected(prev => { const next = new Set(prev); if (next.has(i)) next.delete(i); else next.add(i); return next; });
  };

  const parseRanges = (input: string, max: number): number[][] => {
    return input.split(",").map(part => {
      const trimmed = part.trim();
      if (trimmed.includes("-")) {
        const [start, end] = trimmed.split("-").map(Number);
        return Array.from({ length: Math.min(end, max) - Math.max(start, 1) + 1 }, (_, i) => Math.max(start, 1) - 1 + i);
      }
      const num = Number(trimmed);
      return num >= 1 && num <= max ? [num - 1] : [];
    });
  };

  const handleSplit = useCallback(async () => {
    if (!file) return;
    if (quota.exhausted) return;
    setStage("processing"); setProgress(0);

    // Wave 4: dual-path — telemetry record via Execution Engine (best-effort).
    if (eligibility.eligible) {
      try {
        void engine.run({
          toolSlug: TOOL_SLUG,
          params: { file: "", ranges: [], mode: splitMode, page_count: pageCount, dual_path: true } as any,
          priority: "low",
        }).catch(() => {});
      } catch { /* legacy path continues */ }
    }

    const results = await run(async () => {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const srcDoc = await PDFDocument.load(bytes);
      const total = srcDoc.getPageCount();
      const out: { name: string; data: Uint8Array }[] = [];

      if (splitMode === "all") {
        for (let i = 0; i < total; i++) {
          const newDoc = await PDFDocument.create();
          const [page] = await newDoc.copyPages(srcDoc, [i]);
          newDoc.addPage(page);
          out.push({ name: `page_${i + 1}.pdf`, data: await newDoc.save() });
          setProgress(Math.round(((i + 1) / total) * 100));
        }
      } else if (splitMode === "range") {
        const groups = parseRanges(rangeInput, total);
        for (let g = 0; g < groups.length; g++) {
          const indices = groups[g];
          if (indices.length === 0) continue;
          const newDoc = await PDFDocument.create();
          const pages = await newDoc.copyPages(srcDoc, indices);
          pages.forEach(p => newDoc.addPage(p));
          out.push({ name: `split_${g + 1}.pdf`, data: await newDoc.save() });
          setProgress(Math.round(((g + 1) / groups.length) * 100));
        }
      } else if (splitMode === "every") {
        const chunks = Math.ceil(total / everyN);
        for (let c = 0; c < chunks; c++) {
          const start = c * everyN;
          const end = Math.min(start + everyN, total);
          const indices = Array.from({ length: end - start }, (_, i) => start + i);
          const newDoc = await PDFDocument.create();
          const pages = await newDoc.copyPages(srcDoc, indices);
          pages.forEach(p => newDoc.addPage(p));
          out.push({ name: `part_${c + 1}.pdf`, data: await newDoc.save() });
          setProgress(Math.round(((c + 1) / chunks) * 100));
        }
      } else if (splitMode === "select") {
        const indices = Array.from(selected).sort((a, b) => a - b);
        if (indices.length > 0) {
          const newDoc = await PDFDocument.create();
          const pages = await newDoc.copyPages(srcDoc, indices);
          pages.forEach(p => newDoc.addPage(p));
          out.push({ name: `selected_pages.pdf`, data: await newDoc.save() });
        }
        setProgress(100);
      }
      return out;
    }, { bytesIn: file.size, errorToast: "Failed to split this PDF" });

    if (results) {
      setResultFiles(results);
      setStage("done");
    } else {
      setStage("options");
    }
  }, [file, quota.exhausted, eligibility.eligible, engine, splitMode, rangeInput, everyN, selected, pageCount, run]);

  const handleReset = () => {
    setFile(null); setPageCount(0); setStage("upload"); setResultFiles([]); setProgress(0);
    setRangeInput(""); setSplitMode("all"); setSelected(new Set());
  };

  return (
    <ToolPageShell title="Split PDF" description="Separate a PDF into individual pages" icon={Scissors} colorClass="bg-role-document">
      {stage === "upload" && (
        <div className="space-y-4">
          <div className="flex items-center justify-end"><QuotaChip toolSlug={TOOL_SLUG} /></div>
          <FileUploadZone accept=".pdf" onFilesSelected={handleFileSelected} label="Drop your PDF file here" sublabel="Upload a PDF to split into pages" />
        </div>
      )}
      {stage === "options" && file && (
        <div className="space-y-6">
          <div className="rounded-xl border bg-card p-6">
            <div className="mb-4 flex items-center justify-between">
              <p className="text-sm text-muted-foreground">
                <strong className="text-foreground">{file.name}</strong> | {pageCount} pages
              </p>
              <QuotaChip toolSlug={TOOL_SLUG} />
            </div>
            <div className="space-y-4">
              <Label className="text-base font-semibold">Split mode</Label>
              <div className="flex flex-wrap gap-2">
                {(["all", "range", "every", "select"] as SplitMode[]).map(mode => (
                  <Button key={mode} variant={splitMode === mode ? "default" : "outline"} size="sm" onClick={() => setSplitMode(mode)}>
                    {mode === "all" && "Every page"}
                    {mode === "range" && "Custom ranges"}
                    {mode === "every" && "Every N pages"}
                    {mode === "select" && "Visual select"}
                  </Button>
                ))}
              </div>
              {splitMode === "range" && (
                <div>
                  <Label>Page ranges (e.g. 1-3, 4, 5-7)</Label>
                  <Input value={rangeInput} onChange={e => setRangeInput(e.target.value)} placeholder="1-3, 4, 5-7" className="mt-1" />
                </div>
              )}
              {splitMode === "every" && (
                <div>
                  <Label>Pages per file</Label>
                  <Input type="number" min={1} max={pageCount} value={everyN} onChange={e => setEveryN(Number(e.target.value))} className="mt-1 w-24" />
                </div>
              )}
              {splitMode === "select" && (
                <div className="mt-4">
                  <p className="text-sm text-muted-foreground mb-3">Click pages to include in output ({selected.size} selected)</p>
                  <PdfThumbnailGrid file={file} pageCount={pageCount} selectedPages={selected} onTogglePage={togglePage} selectionMode="include" />
                </div>
              )}
            </div>
          </div>
          <div className="flex flex-col items-center gap-2">
            {quota.exhausted && (
              <p className="text-sm text-destructive" role="alert">
                Monthly quota reached for this tool. Try again next month or upgrade your plan.
              </p>
            )}
            <Button onClick={handleSplit} size="lg" disabled={quota.exhausted || (splitMode === "select" && selected.size === 0)}>Split PDF</Button>
          </div>
        </div>
      )}
      {stage === "processing" && <ProcessingView progress={progress} message="Splitting your PDF..." />}
      {stage === "done" && resultFiles.length === 1 && (
        <DownloadResult fileData={resultFiles[0].data} fileName={resultFiles[0].name} onReset={handleReset} />
      )}
      {stage === "done" && resultFiles.length > 1 && (
        <DownloadZipResult files={resultFiles} onReset={handleReset} />
      )}
    </ToolPageShell>
  );
};

export default SplitPdf;
