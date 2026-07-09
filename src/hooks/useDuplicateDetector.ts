import { useCallback, useState } from "react";
import { useHeavyTaskWorker } from "@/hooks/useHeavyTaskWorker";
import { toast } from "sonner";

// Detects duplicate files across an upload set by hashing bytes off-main-thread.
// Returns a stable list of duplicate names + a check() function to run whenever
// the file list changes. Fails silently if the worker is unavailable.
export function useDuplicateDetector() {
  const { run } = useHeavyTaskWorker();
  const [duplicates, setDuplicates] = useState<string[]>([]);

  const check = useCallback(
    async (files: File[]) => {
      if (files.length < 2) {
        setDuplicates([]);
        return [] as string[];
      }
      try {
        const hashes = await Promise.all(
          files.map(async (f) => {
            const buf = await f.arrayBuffer();
            return run<string>({ op: "sha256", payload: buf });
          })
        );
        const seen = new Set<string>();
        const dupes: string[] = [];
        hashes.forEach((h, i) => {
          if (seen.has(h)) dupes.push(files[i].name);
          else seen.add(h);
        });
        setDuplicates(dupes);
        if (dupes.length > 0) {
          toast.warning(
            `Duplicate file${dupes.length > 1 ? "s" : ""} detected: ${dupes.join(", ")}`
          );
        }
        return dupes;
      } catch {
        return [];
      }
    },
    [run]
  );

  const reset = useCallback(() => setDuplicates([]), []);

  return { duplicates, check, reset };
}
