// Wave C - Thin wrapper that delegates to ResultShell. Public API (Blob) preserved.
import { Download } from "lucide-react";
import { saveAs } from "file-saver";
import { ResultShell } from "@/components/result/ResultShell";

interface DownloadResultFileProps {
  blob: Blob;
  fileName: string;
  onReset: () => void;
  toolName?: string;
  inputNames?: string[];
}

const DownloadResultFile = ({ blob, fileName, onReset, toolName, inputNames }: DownloadResultFileProps) => {
  const sizeKB = (blob.size / 1024).toFixed(0);
  const sizeMB = (blob.size / (1024 * 1024)).toFixed(2);
  const displaySize = blob.size > 1024 * 1024 ? `${sizeMB} MB` : `${sizeKB} KB`;

  return (
    <ResultShell
      files={[{ name: fileName, blob }]}
      subtitle={`${fileName} | ${displaySize}`}
      announcement={`Done. ${fileName} is ready to download, ${displaySize}.`}
      totalBytes={blob.size}
      onReset={onReset}
      toolName={toolName}
      inputNames={inputNames}
      primary={{
        label: (
          <>
            <Download className="h-4 w-4" /> Download
          </>
        ),
        onClick: () => saveAs(blob, fileName),
      }}
    />
  );
};

export default DownloadResultFile;
