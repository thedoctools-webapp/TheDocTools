import { useState } from "react";
import { FileInput } from "lucide-react";
import { PDFDocument } from "pdf-lib";
import ToolPageLayout from "@/components/ToolPageLayout";
import FileUploadZone from "@/components/FileUploadZone";
import ProcessingView from "@/components/ProcessingView";
import DownloadResult from "@/components/DownloadResult";
import HowToUseSection from "@/components/HowToUseSection";
import FAQSection from "@/components/FAQSection";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { toast } from "sonner";
import { useToolRun } from "@/hooks/useToolRun";

type Stage = "upload" | "options" | "processing" | "done";

interface FormFieldDef {
  name: string;
  type: "text" | "checkbox" | "dropdown";
  value: string;
  options?: string[];
}

const FillPdfForms = () => {
  const { run } = useToolRun("fill-pdf-forms");
  const [file, setFile] = useState<File | null>(null);
  const [stage, setStage] = useState<Stage>("upload");
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState<Uint8Array | null>(null);
  const [fields, setFields] = useState<FormFieldDef[]>([]);

  const handleFileSelected = async (files: File[]) => {
    const f = files[0];
    setFile(f);
    try {
      const bytes = new Uint8Array(await f.arrayBuffer());
      const pdfDoc = await PDFDocument.load(bytes, { ignoreEncryption: true });
      const form = pdfDoc.getForm();
      const pdfFields = form.getFields();
      const defs: FormFieldDef[] = pdfFields.map(field => {
        const name = field.getName();
        const type = field.constructor.name;
        if (type.includes("Check")) return { name, type: "checkbox" as const, value: "false" };
        if (type.includes("Dropdown") || type.includes("OptionList")) {
          return { name, type: "dropdown" as const, value: "", options: [] };
        }
        return { name, type: "text" as const, value: "" };
      });
      setFields(defs);
      if (defs.length === 0) toast.info("No form fields detected in this PDF");
      setStage("options");
    } catch {
      toast.error("Could not read form fields");
    }
  };

  const updateField = (idx: number, value: string) => {
    setFields(prev => prev.map((f, i) => i === idx ? { ...f, value } : f));
  };

  const handleProcess = async () => {
    if (!file) return;
    setStage("processing"); setProgress(20);
    const out = await run(async () => {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const pdfDoc = await PDFDocument.load(bytes, { ignoreEncryption: true });
      const form = pdfDoc.getForm();
      setProgress(50);

      for (const field of fields) {
        try {
          if (field.type === "text" && field.value) {
            const tf = form.getTextField(field.name);
            tf.setText(field.value);
          } else if (field.type === "checkbox") {
            const cb = form.getCheckBox(field.name);
            if (field.value === "true") cb.check(); else cb.uncheck();
          }
        } catch { /* skip unrecognized fields */ }
      }

      form.flatten();
      setProgress(80);
      const pdfBytes = await pdfDoc.save();
      setProgress(100);
      return pdfBytes;
    }, { bytesIn: file.size, errorToast: "Failed to fill form" });

    if (out) { setResult(out); setStage("done"); } else { setStage("options"); }
  };

  const handleReset = () => { setFile(null); setResult(null); setStage("upload"); setProgress(0); setFields([]); };

  return (
    <ToolPageLayout title="Fill PDF Forms" description="Detect form fields, fill them in, and flatten the result" icon={FileInput} colorClass="bg-tool-fill-forms">
      {stage === "upload" && <FileUploadZone accept=".pdf" onFilesSelected={handleFileSelected} label="Drop your PDF form here" />}
      {stage === "options" && (
        <div className="space-y-6">
          <div className="rounded-xl border bg-card p-6 space-y-4">
            <p className="text-sm text-muted-foreground"><strong className="text-foreground">{file?.name}</strong> — {fields.length} fields detected</p>
            {fields.length === 0 && <p className="text-sm text-muted-foreground">No fillable form fields found.</p>}
            {fields.map((field, idx) => (
              <div key={idx} className="space-y-1">
                <Label className="text-xs">{field.name}</Label>
                {field.type === "text" && (
                  <Input value={field.value} onChange={e => updateField(idx, e.target.value)} placeholder={`Enter ${field.name}...`} />
                )}
                {field.type === "checkbox" && (
                  <div className="flex items-center gap-2">
                    <Checkbox checked={field.value === "true"} onCheckedChange={c => updateField(idx, c ? "true" : "false")} />
                    <span className="text-sm text-muted-foreground">Checked</span>
                  </div>
                )}
              </div>
            ))}
          </div>
          <div className="flex justify-center"><Button onClick={handleProcess} size="lg">Fill & Flatten PDF</Button></div>
        </div>
      )}
      {stage === "processing" && <ProcessingView progress={progress} message="Filling form fields..." />}
      {stage === "done" && result && <DownloadResult fileData={result} fileName={`filled_${file?.name}`} onReset={handleReset} />}
      <HowToUseSection steps={["Upload a PDF with form fields", "Fill in the detected fields", "Click Fill & Flatten PDF", "Download the completed PDF"]} />
      <FAQSection />
    </ToolPageLayout>
  );
};

export default FillPdfForms;
