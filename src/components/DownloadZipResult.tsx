import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { CheckCircle2, Download, RotateCcw, LayoutGrid } from "lucide-react";
import { Button } from "@/components/ui/button";
import { saveAs } from "file-saver";
import { announce } from "@/lib/toolAnnouncer";
import { openInCanvas, bytesToBlob } from "@/lib/openInCanvas";
import { recordJob } from "@/lib/jobStore";
import { toast } from "sonner";
import NextToolSuggestion from "@/components/NextToolSuggestion";

interface PdfFile {
  name: string;
  data: Uint8Array;
}

interface DownloadZipResultProps {
  files: PdfFile[];
  onReset: () => void;
  toolName?: string;
  inputNames?: string[];
}

const DownloadZipResult = ({ files, onReset, toolName, inputNames }: DownloadZipResultProps) => {
  const [opening, setOpening] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    announce(`Done. ${files.length} file${files.length === 1 ? "" : "s"} ready to download.`);
    const totalSize = files.reduce((n, f) => n + f.data.length, 0);
    void recordJob({
      tool: toolName || document.title.split("|")[0].trim() || "DocTools",
      toolHref: location.pathname,
      inputNames: inputNames ?? [],
      outputName: files[0]?.name ?? `${files.length} files`,
      outputSize: totalSize,
      outputCount: files.length,
      status: "succeeded",
    });
  }, [files, location.pathname, toolName, inputNames]);

  const handleDownloadAll = () => {
    files.forEach((file) => {
      saveAs(bytesToBlob(file.data), file.name);
    });
  };

  const handleOpenInCanvas = async () => {
    try {
      setOpening(true);
      await openInCanvas(files.map((f) => ({ name: f.name, blob: bytesToBlob(f.data) })));
      toast.success(`Opened ${files.length} file${files.length === 1 ? "" : "s"} in Canvas`);
      navigate("/workspace");
    } catch {
      toast.error("Could not open in Canvas");
    } finally {
      setOpening(false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="flex flex-col items-center gap-6 py-12"
    >
      <motion.div
        initial={{ scale: 0 }}
        animate={{ scale: 1 }}
        transition={{ type: "spring", stiffness: 200, delay: 0.1 }}
      >
        <CheckCircle2 className="h-16 w-16 text-role-document" />
      </motion.div>
      <div className="text-center">
        <h2 className="font-display text-xl font-semibold text-foreground">Done!</h2>
        <p className="mt-1 text-sm text-muted-foreground">{files.length} files ready to download</p>
      </div>
      <div className="flex flex-wrap items-center justify-center gap-3">
        <Button onClick={handleDownloadAll} size="lg" className="gap-2">
          <Download className="h-4 w-4" /> Download all ({files.length})
        </Button>
        <Button
          onClick={handleOpenInCanvas}
          variant="secondary"
          size="lg"
          className="gap-2"
          disabled={opening}
        >
          <LayoutGrid className="h-4 w-4" /> Open in Canvas
        </Button>
        <Button onClick={onReset} variant="outline" size="lg" className="gap-2">
          <RotateCcw className="h-4 w-4" /> Process another
        </Button>
      </div>
      <NextToolSuggestion />
    </motion.div>
  );
};

export default DownloadZipResult;
