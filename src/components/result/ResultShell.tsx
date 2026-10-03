// Wave C - Unified result panel used by DownloadResult, DownloadResultFile,
// and DownloadZipResult. Keeps the public-facing wrappers stable so 90+
// existing tool pages do not need to change imports, while eliminating the
// duplicated markup, motion, and history-recording code that lived in each
// variant.
import { useEffect, useRef, useState, type ReactNode } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { CheckCircle2, RotateCcw, LayoutGrid } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { announce } from "@/lib/toolAnnouncer";
import { openInCanvas } from "@/lib/openInCanvas";
import { recordJob } from "@/lib/jobStore";
import NextToolSuggestion from "@/components/NextToolSuggestion";

export interface ResultShellFile {
  name: string;
  blob: Blob;
}

interface ResultShellProps {
  files: ResultShellFile[];
  /** Copy under the checkmark, e.g. "file.pdf | 2.4 MB" or "3 files ready". */
  subtitle: string;
  /** Screen-reader announcement fired once on mount. */
  announcement: string;
  /** Primary action label + click handler (download/download all). */
  primary: { label: ReactNode; onClick: () => void };
  onReset: () => void;
  toolName?: string;
  inputNames?: string[];
  /** Total bytes of the produced output, used for history telemetry. */
  totalBytes: number;
}

export function ResultShell({
  files,
  subtitle,
  announcement,
  primary,
  onReset,
  toolName,
  inputNames,
  totalBytes,
}: ResultShellProps) {
  const [opening, setOpening] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();

  const rootRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // Bring the result and download button into view (mainly for phones).
    const el = rootRef.current;
    if (el) {
      const r = el.getBoundingClientRect();
      if (r.top < 0 || r.top > window.innerHeight * 0.6) {
        const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        el.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
      }
    }
    announce(announcement);
    void recordJob({
      tool: toolName || document.title.split("|")[0].trim() || "DocTools",
      toolHref: location.pathname,
      inputNames: inputNames ?? [],
      outputName: files[0]?.name ?? `${files.length} files`,
      outputSize: totalBytes,
      outputCount: files.length,
      status: "succeeded",
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleOpenInCanvas = async () => {
    try {
      setOpening(true);
      await openInCanvas(files);
      toast.success(
        files.length === 1
          ? "Opened in Canvas"
          : `Opened ${files.length} files in Canvas`,
      );
      navigate("/workspace");
    } catch {
      toast.error("Could not open in Canvas");
    } finally {
      setOpening(false);
    }
  };

  return (
    <motion.div
      ref={rootRef}
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="flex scroll-mt-20 flex-col items-center gap-6 py-12"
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
        <p className="mt-1 text-sm text-muted-foreground">{subtitle}</p>
      </div>
      <div className="flex flex-wrap items-center justify-center gap-3">
        <Button onClick={primary.onClick} size="lg" className="gap-2">
          {primary.label}
        </Button>
        <Button
          onClick={handleOpenInCanvas}
          variant="secondary"
          size="lg"
          className="gap-2"
          disabled={opening}
          loading={opening}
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
}
