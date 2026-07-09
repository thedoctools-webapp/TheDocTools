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

interface DownloadResultProps {
  fileData: Uint8Array;
  fileName: string;
  onReset: () => void;
  /** Optional | overrides the derived tool name from document.title. */
  toolName?: string;
  /** Optional | original input filenames (for history context). */
  inputNames?: string[];
}

const DownloadResult = ({ fileData, fileName, onReset, toolName, inputNames }: DownloadResultProps) => {
  const [opening, setOpening] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  const sizeKB = (fileData.length / 1024).toFixed(0);
  const sizeMB = (fileData.length / (1024 * 1024)).toFixed(2);
  const displaySize = fileData.length > 1024 * 1024 ? `${sizeMB} MB` : `${sizeKB} KB`;

  useEffect(() => {
    announce(`Done. ${fileName} is ready to download, ${displaySize}.`);
    // Fire-and-forget history write. Failure never blocks the UI.
    void recordJob({
      tool: toolName || document.title.split("|")[0].trim() || "DocTools",
      toolHref: location.pathname,
      inputNames: inputNames ?? [],
      outputName: fileName,
      outputSize: fileData.length,
      outputCount: 1,
      status: "succeeded",
    });
  }, [fileName, displaySize, fileData.length, location.pathname, toolName, inputNames]);


  const handleDownload = () => {
    saveAs(bytesToBlob(fileData), fileName);
  };

  const handleOpenInCanvas = async () => {
    try {
      setOpening(true);
      await openInCanvas([{ name: fileName, blob: bytesToBlob(fileData) }]);
      toast.success("Opened in Canvas");
      navigate("/workspace");
    } catch (e) {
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
        <p className="mt-1 text-sm text-muted-foreground">
          {fileName} · {displaySize}
        </p>
      </div>
      <div className="flex flex-wrap items-center justify-center gap-3">
        <Button onClick={handleDownload} size="lg" className="gap-2">
          <Download className="h-4 w-4" /> Download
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

export default DownloadResult;
