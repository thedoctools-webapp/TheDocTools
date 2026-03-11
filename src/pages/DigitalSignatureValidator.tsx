import { useState } from "react";
import { BadgeCheck } from "lucide-react";
import { PDFDocument } from "pdf-lib";
import ToolPageLayout from "@/components/ToolPageLayout";
import FileUploadZone from "@/components/FileUploadZone";
import HowToUseSection from "@/components/HowToUseSection";
import FAQSection from "@/components/FAQSection";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";

interface SigInfo { name: string; fieldName: string; }

const DigitalSignatureValidator = () => {
  const [file, setFile] = useState<File | null>(null);
  const [signatures, setSignatures] = useState<SigInfo[]>([]);
  const [analyzed, setAnalyzed] = useState(false);

  const handleFileSelected = async (files: File[]) => {
    const f = files[0];
    setFile(f);
    setAnalyzed(false);
    try {
      const bytes = new Uint8Array(await f.arrayBuffer());
      const pdfDoc = await PDFDocument.load(bytes, { ignoreEncryption: true });
      const form = pdfDoc.getForm();
      const fields = form.getFields();
      const sigs: SigInfo[] = [];

      for (const field of fields) {
        const typeName = field.constructor.name;
        if (typeName.includes("Signature") || typeName.includes("PDFSignature")) {
          sigs.push({ name: field.getName(), fieldName: typeName });
        }
      }

      // Also scan for AcroForm signature by checking field types
      if (sigs.length === 0) {
        // Check raw catalog for Sig type fields
        for (const field of fields) {
          const name = field.getName().toLowerCase();
          if (name.includes("sig") || name.includes("sign")) {
            sigs.push({ name: field.getName(), fieldName: field.constructor.name });
          }
        }
      }

      setSignatures(sigs);
      setAnalyzed(true);
      if (sigs.length === 0) toast.info("No digital signature fields found in this PDF");
      else toast.success(`Found ${sigs.length} signature field(s)`);
    } catch {
      toast.error("Could not analyze PDF");
    }
  };

  const handleReset = () => { setFile(null); setSignatures([]); setAnalyzed(false); };

  return (
    <ToolPageLayout title="Digital Signature Validator" description="Detect and inspect digital signature fields in PDFs" icon={BadgeCheck} colorClass="bg-tool-sig-validator">
      {!analyzed && <FileUploadZone accept=".pdf" onFilesSelected={handleFileSelected} label="Drop your signed PDF here" />}
      {analyzed && (
        <div className="space-y-6">
          <div className="rounded-xl border bg-card p-6 space-y-4">
            <p className="text-sm text-muted-foreground"><strong className="text-foreground">{file?.name}</strong></p>
            {signatures.length === 0 ? (
              <div className="py-6 text-center">
                <p className="text-lg font-semibold text-foreground">No Signatures Found</p>
                <p className="text-sm text-muted-foreground mt-1">This PDF does not contain any digital signature fields.</p>
              </div>
            ) : (
              <div className="space-y-3">
                <p className="text-sm font-medium text-foreground">{signatures.length} signature field(s) detected:</p>
                {signatures.map((sig, idx) => (
                  <div key={idx} className="rounded-lg border bg-muted/30 p-4">
                    <p className="text-sm font-medium text-foreground">{sig.name}</p>
                    <p className="text-xs text-muted-foreground">Field type: {sig.fieldName}</p>
                    <p className="text-xs text-primary mt-1">✓ Signature field present</p>
                  </div>
                ))}
                <p className="text-xs text-muted-foreground">Note: Full cryptographic validation requires server-side certificate verification. This tool detects and displays signature field information.</p>
              </div>
            )}
          </div>
          <div className="flex justify-center">
            <Button onClick={handleReset} variant="outline" size="lg">Analyze another PDF</Button>
          </div>
        </div>
      )}
      <HowToUseSection steps={["Upload a digitally signed PDF", "View detected signature fields", "Check signature field details"]} />
      <FAQSection />
    </ToolPageLayout>
  );
};

export default DigitalSignatureValidator;
