// Reusable batch runner: drop many compatible files, process them all in the
// browser, then download the results individually or together as one ZIP.
// Tools supply only the per-file transform; queue state, progress, aggregate
// announcements and the ZIP packaging live here.
import { useCallback, useRef, useState } from "react";
import JSZip from "jszip";
import { saveAs } from "file-saver";
import { Download, Package, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import FileUploadZone from "@/components/FileUploadZone";
import { BatchQueue, type BatchItem } from "@/components/tool/BatchQueue";
import { runBatch } from "@/lib/batchProcess";
import { bytesToBlob } from "@/lib/openInCanvas";

export interface BatchRunnerProps {
  /** Per-file transform. Return the output bytes and preferred filename. */
  process: (file: File, index: number) => Promise<{ name: string; data: Uint8Array }>;
  accept?: string;
  maxFiles?: number;
  maxSizeMB?: number;
  /** Base name for the combined archive, without the .zip extension. */
  zipName?: string;
  label?: string;
  sublabel?: string;
  itemLabel?: string;
}

export function BatchRunner({
  process,
  accept = "*/*",
  maxFiles = 50,
  maxSizeMB = 100,
  zipName = "doctools-batch",
  label,
  sublabel,
  itemLabel = "files",
}: BatchRunnerProps) {
  const [items, setItems] = useState<BatchItem[]>([]);
  const [outputs, setOutputs] = useState<{ name: string; data: Uint8Array }[]>([]);
  const [running, setRunning] = useState(false);
  const zipping = useRef(false);

  const reset = useCallback(() => {
    setItems([]);
    setOutputs([]);
    setRunning(false);
  }, []);

  const start = useCallback(
    async (files: File[]) => {
      if (!files.length) return;
      setOutputs([]);
      setRunning(true);
      setItems(
        files.map((f, i) => ({
          id: `${i}-${f.name}`,
          name: f.name,
          status: "queued" as const,
          size: f.size,
        })),
      );

      const result = await runBatch({
        files,
        itemLabel,
        process: async (file, index) => {
          setItems((prev) =>
            prev.map((it, i) => (i === index ? { ...it, status: "running", progress: 10 } : it)),
          );
          try {
            const out = await process(file, index);
            setItems((prev) =>
              prev.map((it, i) =>
                i === index ? { ...it, status: "success", progress: 100, size: out.data.length } : it,
              ),
            );
            return out;
          } catch (err) {
            const message = err instanceof Error ? err.message : String(err);
            setItems((prev) =>
              prev.map((it, i) => (i === index ? { ...it, status: "failed", error: message } : it)),
            );
            throw err;
          }
        },
      });

      setOutputs(result.outputs);
      setRunning(false);
    },
    [process, itemLabel],
  );

  const downloadZip = useCallback(async () => {
    if (zipping.current || !outputs.length) return;
    zipping.current = true;
    try {
      const zip = new JSZip();
      const used = new Map<string, number>();
      outputs.forEach((o) => {
        const seen = used.get(o.name) ?? 0;
        used.set(o.name, seen + 1);
        const name = seen === 0 ? o.name : o.name.replace(/(\.[^.]+)?$/, `-${seen}$1`);
        zip.file(name, o.data);
      });
      const blob = await zip.generateAsync({ type: "blob" });
      saveAs(blob, `${zipName}.zip`);
    } finally {
      zipping.current = false;
    }
  }, [outputs, zipName]);

  const downloadEach = useCallback(() => {
    outputs.forEach((o) => saveAs(bytesToBlob(o.data), o.name));
  }, [outputs]);

  return (
    <div className="space-y-4">
      {items.length === 0 ? (
        <FileUploadZone
          accept={accept}
          multiple
          maxFiles={maxFiles}
          maxSizeMB={maxSizeMB}
          onFilesSelected={start}
          label={label ?? `Drop up to ${maxFiles} files`}
          sublabel={sublabel ?? "Everything is processed in your browser | nothing is uploaded"}
        />
      ) : (
        <>
          <BatchQueue items={items} />
          <div className="flex flex-wrap gap-2">
            <Button onClick={downloadZip} disabled={running || !outputs.length} className="min-h-11">
              <Package className="h-4 w-4" /> Download all as ZIP ({outputs.length})
            </Button>
            <Button
              variant="outline"
              onClick={downloadEach}
              disabled={running || !outputs.length}
              className="min-h-11"
            >
              <Download className="h-4 w-4" /> Save files separately
            </Button>
            <Button variant="ghost" onClick={reset} disabled={running} className="min-h-11">
              <RotateCcw className="h-4 w-4" /> Start over
            </Button>
          </div>
        </>
      )}
    </div>
  );
}

export default BatchRunner;
