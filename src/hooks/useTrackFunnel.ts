// R8 | Shared funnel-tracking hook. Emits `tool_open` once per mount so every
// tool page contributes to the funnel dashboard without page-by-page edits.
// Called from ToolPageLayout so all ~380 tools inherit the instrumentation.
import { useEffect } from "react";
import { trackFunnel } from "@/lib/funnel";

export function useTrackToolOpen(tool: string, category?: string) {
  useEffect(() => {
    if (!tool) return;
    trackFunnel("tool_open", { tool, category });
    // Intentionally only depend on tool + category | one emission per tool
    // page mount is the intended cardinality.
  }, [tool, category]);
}
