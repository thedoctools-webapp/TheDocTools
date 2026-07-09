// R12 | Tool funnel helpers. Small typed wrappers around trackFunnel so tool
// authors get one import that covers the mid-funnel steps (file_selected,
// processing_started/done, download_clicked) without memorizing the event
// vocabulary. Every helper is fire-and-forget | never throws.
import { trackFunnel } from "@/lib/funnel";

export function trackFileSelected(tool: string, files: File[] | FileList | null) {
  const list = files ? Array.from(files as ArrayLike<File>) : [];
  const bytes = list.reduce((sum, f) => sum + (f?.size ?? 0), 0);
  trackFunnel("file_selected", {
    tool,
    file_count: list.length,
    file_bytes: bytes,
  });
}

export function trackProcessingStarted(tool: string) {
  trackFunnel("processing_started", { tool });
}

export function trackProcessingDone(
  tool: string,
  outcome: "success" | "error",
  duration_ms?: number,
  error_code?: string,
) {
  trackFunnel("processing_done", { tool, outcome, duration_ms, error_code });
}

export function trackDownloadClicked(tool: string, file_bytes?: number) {
  trackFunnel("download_clicked", { tool, file_bytes });
}
