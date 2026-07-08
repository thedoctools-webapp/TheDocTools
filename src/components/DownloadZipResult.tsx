import { motion } from "framer-motion";
import { CheckCircle2, Download, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { saveAs } from "file-saver";

interface PdfFile {
  name: string;
  data: Uint8Array;
}

interface DownloadZipResultProps {
  files: PdfFile[];
  onReset: () => void;
}

const DownloadZipResult = ({ files, onReset }: DownloadZipResultProps) => {
  const handleDownloadAll = () => {
    files.forEach((file) => {
      const blob = new Blob([file.data as unknown as ArrayBuffer], { type: "application/pdf" });
      saveAs(blob, file.name);
    });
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
        <CheckCircle2 className="h-16 w-16 text-tool-compress" />
      </motion.div>
      <div className="text-center">
        <h2 className="font-display text-xl font-semibold text-foreground">Done!</h2>
        <p className="mt-1 text-sm text-muted-foreground">{files.length} files ready to download</p>
      </div>
      <div className="flex items-center gap-3">
        <Button onClick={handleDownloadAll} size="lg" className="gap-2">
          <Download className="h-4 w-4" /> Download All ({files.length} files)
        </Button>
        <Button onClick={onReset} variant="outline" size="lg" className="gap-2">
          <RotateCcw className="h-4 w-4" /> Process another
        </Button>
      </div>
    </motion.div>
  );
};

export default DownloadZipResult;
