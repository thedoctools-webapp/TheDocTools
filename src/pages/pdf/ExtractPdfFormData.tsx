import { useState } from "react";
import { FileOutput } from "lucide-react";
import { PDFDocument } from "pdf-lib";
import ToolPageLayout from "@/components/ToolPageLayout";
import FileUploadZone from "@/components/FileUploadZone";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";

const ExtractPdfFormData = () => {
  const [formData, setFormData] = useState<{ name: string; value: string }[]>([]);
  const [fileName, setFileName] = useState("");

  const handleFileSelected = async (files: File[]) => {
    const f = files[0]; if (!f) return;
    try {
      const bytes = new Uint8Array(await f.arrayBuffer());
      const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
      const form = doc.getForm();
      const fields = form.getFields();
      const data = fields.map(field => ({
        name: field.getName(),
        value: (() => {
          try {
            const tf = form.getTextField(field.getName());
            return tf.getText() || "";
          } catch {
            try {
              const cb = form.getCheckBox(field.getName());
              return cb.isChecked() ? "Checked" : "Unchecked";
            } catch {
              try {
                const dd = form.getDropdown(field.getName());
                return dd.getSelected().join(", ");
              } catch { return "(unsupported type)"; }
            }
          }
        })(),
      }));
      setFormData(data);
      setFileName(f.name);
      if (data.length === 0) toast.info("No form fields found in this PDF.");
    } catch { toast.error("Failed to read PDF form data."); }
  };

  const handleExport = () => {
    const csv = "Field Name,Value\n" + formData.map(d => `"${d.name}","${d.value}"`).join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a"); a.href = url; a.download = "form_data.csv"; a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <ToolPageLayout title="Extract PDF Form Data" description="Extract form field values from fillable PDFs" icon={FileOutput} colorClass="bg-tool-fill-forms">
      {formData.length === 0 && <FileUploadZone accept=".pdf" onFilesSelected={handleFileSelected} label="Drop your fillable PDF here" sublabel="We'll extract all form field values" />}
      {formData.length > 0 && (
        <div className="space-y-4 py-6">
          <p className="text-center text-sm text-muted-foreground">{fileName} — {formData.length} fields found</p>
          <div className="rounded-xl border bg-card overflow-hidden max-h-96 overflow-y-auto">
            <table className="w-full text-sm">
              <thead><tr className="border-b bg-muted/50"><th className="p-3 text-left">Field</th><th className="p-3 text-left">Value</th></tr></thead>
              <tbody>{formData.map((d, i) => (
                <tr key={i} className="border-b last:border-0"><td className="p-3 font-mono text-xs">{d.name}</td><td className="p-3">{d.value || <span className="text-muted-foreground italic">empty</span>}</td></tr>
              ))}</tbody>
            </table>
          </div>
          <div className="flex justify-center gap-4">
            <Button onClick={handleExport}>Export as CSV</Button>
            <Button variant="outline" onClick={() => { setFormData([]); setFileName(""); }}>Check another</Button>
          </div>
        </div>
      )}
    </ToolPageLayout>
  );
};

export default ExtractPdfFormData;
