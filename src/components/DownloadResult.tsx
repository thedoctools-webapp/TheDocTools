// Wave C - Thin wrapper that delegates to ResultShell. The public API
// (fileData: Uint8Array + fileName) is preserved so every existing tool
// page keeps working without touching imports.
import { Download } from "lucide-react";
import { saveAs } from "file-saver";
import { bytesToBlob } from "@/lib/openInCanvas";
import { ResultShell } from "@/components/result/ResultShell";

interface DownloadResultProps {
  fileData: Uint8Array;
  fileName: string;
  onReset: () => void;
  toolName?: string;
  inputNames?: string[];
}

const DownloadResult = ({ fileData, fileName, onReset, toolName, inputNames }: DownloadResultProps) => {
  const blob = bytesToBlob(fileData);
  const sizeKB = (fileData.length / 1024).toFixed(0);
  const sizeMB = (fileData.length / (1024 * 1024)).toFixed(2);
  const displaySize = fileData.length > 1024 * 1024 ? `${sizeMB} MB` : `${sizeKB} KB`;

  return (
    <ResultShell
      files={[{ name: fileName, blob }]}
      subtitle={`${fileName} | ${displaySize}`}
      announcement={`Done. ${fileName} is ready to download, ${displaySize}.`}
      totalBytes={fileData.length}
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

export default DownloadResult;
