import { useState } from "react";
import { Edit } from "lucide-react";
import JSZip from "jszip";
import { saveAs } from "file-saver";
import ToolPageLayout from "@/components/ToolPageLayout";
import FileUploadZone from "@/components/FileUploadZone";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useDuplicateDetector } from "@/hooks/useDuplicateDetector";
import DuplicateFilesBanner from "@/components/DuplicateFilesBanner";
import { toast } from "sonner";

const BatchPdfRenamer = () => {
  const { duplicates, check } = useDuplicateDetector();
  const [files, setFiles] = useState<File[]>([]);
  const [prefix, setPrefix] = useState("doc");
  const [startNum, setStartNum] = useState("1");
  const [done, setDone] = useState(false);

  const handleFilesSelected = (f: File[]) => { setFiles(f); check(f); };

  const handleRename = async () => {
    if (!files.length) return;
    try {
      const zip = new JSZip();
      const start = Number(startNum);
      files.forEach((f, i) => {
        zip.file(`${prefix}_${String(start + i).padStart(3, "0")}.pdf`, f);
      });
      const blob = await zip.generateAsync({ type: "blob" });
      saveAs(blob, "renamed_pdfs.zip");
      setDone(true);
    } catch { toast.error("Failed to rename files."); }
  };

  const handleReset = () => { setFiles([]); setDone(false); };

  return (
    <ToolPageLayout title="Batch PDF Renamer" description="Rename multiple PDF files with a consistent pattern" icon={Edit} colorClass="bg-role-document">
      {files.length === 0 && <FileUploadZone accept=".pdf" multiple onFilesSelected={handleFilesSelected} label="Drop your PDF files here" sublabel="Select multiple PDFs to rename" />}
      {files.length > 0 && !done && (
        <div className="space-y-4 py-6 max-w-md mx-auto">
          <DuplicateFilesBanner duplicates={duplicates} />
          <p className="text-sm text-muted-foreground text-center">{files.length} files selected</p>
          <div><Label>Prefix</Label><Input value={prefix} onChange={e => setPrefix(e.target.value)} className="mt-1" /></div>
          <div><Label>Start number</Label><Input type="number" min={1} value={startNum} onChange={e => setStartNum(e.target.value)} className="mt-1" /></div>
          <p className="text-xs text-muted-foreground">Preview: {prefix}_{String(Number(startNum)).padStart(3, "0")}.pdf, {prefix}_{String(Number(startNum) + 1).padStart(3, "0")}.pdf, ...</p>
          <Button onClick={handleRename} size="lg" className="w-full">Rename & Download ZIP</Button>
        </div>
      )}
      {done && (
        <div className="text-center py-12 space-y-4">
          <p className="text-lg font-semibold text-foreground">✓ Files renamed and downloaded!</p>
          <Button variant="outline" onClick={handleReset}>Rename more files</Button>
        </div>
      )}
    </ToolPageLayout>
  );
};

export default BatchPdfRenamer;
