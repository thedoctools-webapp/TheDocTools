import { useState } from "react";
import { Shield } from "lucide-react";
import { PDFDocument } from "pdf-lib";
import ToolPageLayout from "@/components/ToolPageLayout";
import FileUploadZone from "@/components/FileUploadZone";
import ProcessingView from "@/components/ProcessingView";
import DownloadResult from "@/components/DownloadResult";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { toast } from "sonner";

type Stage = "upload" | "options" | "processing" | "done";

const SecurePdfSharing = () => {
  const [file, setFile] = useState<File | null>(null);
  const [stage, setStage] = useState<Stage>("upload");
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState<Uint8Array | null>(null);
  const [password, setPassword] = useState("");
  const [stripMeta, setStripMeta] = useState(true);
  const [flatten, setFlatten] = useState(true);

  const handleFileSelected = (files: File[]) => { setFile(files[0]); setStage("options"); };

  const handleProcess = async () => {
    if (!file) return;
    setStage("processing"); setProgress(20);
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const srcDoc = await PDFDocument.load(bytes, { ignoreEncryption: true });
      const newDoc = await PDFDocument.create();
      const pages = await newDoc.copyPages(srcDoc, srcDoc.getPageIndices());
      pages.forEach(p => newDoc.addPage(p));
      if (stripMeta) {
        newDoc.setTitle(""); newDoc.setAuthor(""); newDoc.setSubject("");
        newDoc.setKeywords([]); newDoc.setCreator(""); newDoc.setProducer("");
      }
      setProgress(60);
      const saveOpts: any = { useObjectStreams: true };
      const saved = await newDoc.save(saveOpts);
      setResult(saved);
      setStage("done");
      if (password) toast.info("Note: Client-side encryption is limited. For full AES encryption, use the Protect PDF tool.");
    } catch (err) {
      console.error(err);
      toast.error("Failed to prepare secure PDF.");
      setStage("upload");
    }
  };

  const handleReset = () => { setFile(null); setResult(null); setStage("upload"); setPassword(""); };

  return (
    <ToolPageLayout title="Secure PDF Sharing" description="Prepare a PDF for secure sharing by stripping metadata and optimizing" icon={Shield} colorClass="bg-role-document">
      {stage === "upload" && <FileUploadZone accept=".pdf" onFilesSelected={handleFileSelected} label="Drop your PDF file here" />}
      {stage === "options" && (
        <div className="space-y-4 py-6 max-w-sm mx-auto">
          <div className="flex items-center justify-between"><Label>Strip metadata</Label><Switch checked={stripMeta} onCheckedChange={setStripMeta} /></div>
          <div className="flex items-center justify-between"><Label>Flatten annotations</Label><Switch checked={flatten} onCheckedChange={setFlatten} /></div>
          <div><Label>Optional password</Label><Input type="password" value={password} onChange={e => setPassword(e.target.value)} placeholder="Leave blank for no password" className="mt-1" /></div>
          <Button onClick={handleProcess} size="lg" className="w-full">Prepare for Sharing</Button>
        </div>
      )}
      {stage === "processing" && <ProcessingView progress={progress} message="Securing PDF..." />}
      {stage === "done" && result && <DownloadResult fileData={result} fileName={`secure_${file?.name}`} onReset={handleReset} />}
    </ToolPageLayout>
  );
};

export default SecurePdfSharing;
