// Wave C - Thin wrapper that delegates to ResultShell. Public API (Uint8Array files) preserved.
import { Download } from "lucide-react";
import { saveAs } from "file-saver";
import { bytesToBlob } from "@/lib/openInCanvas";
import { ResultShell } from "@/components/result/ResultShell";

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
  const shellFiles = files.map((f) => ({ name: f.name, blob: bytesToBlob(f.data) }));
  const totalSize = files.reduce((n, f) => n + f.data.length, 0);

  return (
    <ResultShell
      files={shellFiles}
      subtitle={`${files.length} files ready to download`}
      announcement={`Done. ${files.length} file${files.length === 1 ? "" : "s"} ready to download.`}
      totalBytes={totalSize}
      onReset={onReset}
      toolName={toolName}
      inputNames={inputNames}
      primary={{
        label: (
          <>
            <Download className="h-4 w-4" /> Download all ({files.length})
          </>
        ),
        onClick: () => {
          shellFiles.forEach((f) => saveAs(f.blob, f.name));
        },
      }}
    />
  );
};

export default DownloadZipResult;
