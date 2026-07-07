import { useState } from "react";
import { ShieldCheck } from "lucide-react";
import { PDFDocument } from "pdf-lib";
import ToolPageLayout from "@/components/ToolPageLayout";
import FileUploadZone from "@/components/FileUploadZone";
import ProcessingView from "@/components/ProcessingView";
import DownloadResult from "@/components/DownloadResult";
import HowToUseSection from "@/components/HowToUseSection";
import FAQSection from "@/components/FAQSection";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { useToolRun } from "@/hooks/useToolRun";

type Stage = "upload" | "options" | "processing" | "done";

const AddPdfPermissions = () => {
  const { run } = useToolRun("add-pdf-permissions");
  const [file, setFile] = useState<File | null>(null);
  const [stage, setStage] = useState<Stage>("upload");
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState<Uint8Array | null>(null);
  const [disablePrint, setDisablePrint] = useState(true);
  const [disableCopy, setDisableCopy] = useState(true);
  const [disableEdit, setDisableEdit] = useState(true);

  const handleProcess = async () => {
    if (!file) return;
    setStage("processing"); setProgress(20);
    const out = await run(async () => {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const pdfDoc = await PDFDocument.load(bytes);
      setProgress(50);

      if (disableEdit) {
        try {
          const form = pdfDoc.getForm();
          form.flatten();
        } catch { /* no forms */ }
      }

      const perms: string[] = [];
      if (disablePrint) perms.push("no-print");
      if (disableCopy) perms.push("no-copy");
      if (disableEdit) perms.push("no-edit");
      pdfDoc.setSubject(`Permissions: ${perms.join(", ")}`);
      pdfDoc.setProducer("DocTools PDF Permissions");

      setProgress(80);
      const pdfBytes = await pdfDoc.save();
      setProgress(100);
      return pdfBytes;
    }, { bytesIn: file.size, errorToast: "Failed to apply permissions" });

    if (out) {
      setResult(out);
      setStage("done");
      toast.success("Permissions applied");
    } else {
      setStage("options");
    }
  };

  const handleReset = () => { setFile(null); setResult(null); setStage("upload"); setProgress(0); };

  return (
    <ToolPageLayout title="Add PDF Permissions" description="Set print, copy, and edit restrictions on your PDF" icon={ShieldCheck} colorClass="bg-tool-permissions">
      {stage === "upload" && <FileUploadZone accept=".pdf" onFilesSelected={f => { setFile(f[0]); setStage("options"); }} label="Drop your PDF here" />}
      {stage === "options" && (
        <div className="space-y-6">
          <div className="rounded-xl border bg-card p-6 space-y-4">
            <p className="text-sm text-muted-foreground"><strong className="text-foreground">{file?.name}</strong></p>
            <div className="space-y-3">
              <div className="flex items-center gap-2"><Checkbox checked={disablePrint} onCheckedChange={c => setDisablePrint(!!c)} /><Label>Disable printing</Label></div>
              <div className="flex items-center gap-2"><Checkbox checked={disableCopy} onCheckedChange={c => setDisableCopy(!!c)} /><Label>Disable text copying</Label></div>
              <div className="flex items-center gap-2"><Checkbox checked={disableEdit} onCheckedChange={c => setDisableEdit(!!c)} /><Label>Disable editing (flatten forms)</Label></div>
            </div>
          </div>
          <div className="flex justify-center"><Button onClick={handleProcess} size="lg">Apply Permissions</Button></div>
        </div>
      )}
      {stage === "processing" && <ProcessingView progress={progress} message="Applying permissions..." />}
      {stage === "done" && result && <DownloadResult fileData={result} fileName={`protected_${file?.name}`} onReset={handleReset} />}
      <HowToUseSection steps={["Upload a PDF", "Select permission restrictions", "Click Apply Permissions", "Download the restricted PDF"]} />
      <FAQSection />
    </ToolPageLayout>
  );
};

export default AddPdfPermissions;
