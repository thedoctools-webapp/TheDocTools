import { useState } from "react";
import { FileInput } from "lucide-react";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import ToolPageLayout from "@/components/ToolPageLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import DownloadResult from "@/components/DownloadResult";
import { toast } from "sonner";

type Field = { label: string; x: number; y: number };

const CreateFillablePdf = () => {
  const [fields, setFields] = useState<Field[]>([{ label: "Full Name", x: 50, y: 700 }, { label: "Email", x: 50, y: 650 }]);
  const [result, setResult] = useState<Uint8Array | null>(null);
  const [newLabel, setNewLabel] = useState("");

  const addField = () => {
    if (!newLabel) return;
    const lastY = fields.length > 0 ? fields[fields.length - 1].y - 50 : 700;
    setFields([...fields, { label: newLabel, x: 50, y: Math.max(50, lastY) }]);
    setNewLabel("");
  };

  const handleGenerate = async () => {
    if (fields.length === 0) { toast.error("Add at least one field."); return; }
    try {
      const doc = await PDFDocument.create();
      const page = doc.addPage([595, 842]);
      const font = await doc.embedFont(StandardFonts.Helvetica);
      const form = doc.getForm();

      for (const field of fields) {
        page.drawText(field.label + ":", { x: field.x, y: field.y, size: 11, font, color: rgb(0.2, 0.2, 0.2) });
        const tf = form.createTextField(field.label.replace(/\s+/g, "_").toLowerCase());
        tf.addToPage(page, { x: field.x + 120, y: field.y - 5, width: 250, height: 20 });
      }
      setResult(await doc.save());
    } catch (err) {
      console.error(err);
      toast.error("Failed to create fillable PDF.");
    }
  };

  return (
    <ToolPageLayout title="Create Fillable PDF" description="Build a PDF with interactive form fields" icon={FileInput} colorClass="bg-tool-fill-forms">
      {!result ? (
        <div className="space-y-4 py-6 max-w-md mx-auto">
          <p className="text-sm font-medium text-foreground">Form Fields</p>
          <div className="space-y-2">
            {fields.map((f, i) => (
              <div key={i} className="flex items-center gap-2 rounded-lg border p-2 bg-card">
                <span className="text-sm flex-1">{f.label}</span>
                <Button variant="ghost" size="sm" onClick={() => setFields(fields.filter((_, j) => j !== i))}>×</Button>
              </div>
            ))}
          </div>
          <div className="flex gap-2">
            <Input value={newLabel} onChange={e => setNewLabel(e.target.value)} placeholder="Field label" onKeyDown={e => e.key === "Enter" && addField()} />
            <Button onClick={addField} variant="outline">Add</Button>
          </div>
          <Button onClick={handleGenerate} size="lg" className="w-full">Create PDF</Button>
        </div>
      ) : (
        <DownloadResult fileData={result} fileName="fillable_form.pdf" onReset={() => setResult(null)} />
      )}
    </ToolPageLayout>
  );
};

export default CreateFillablePdf;
