import type { EngineContext, EngineResult, FileInput } from "../types";
import { run as runImagesToPdf } from "../jpg-to-pdf/engine";

/** Builds one image-backed PDF from camera captures or uploaded JPG/PNG files. */
export async function run(input: FileInput[], _options: Record<string, never>, ctx: EngineContext): Promise<EngineResult> {
  if (input.length === 0) return { ok: false, error: { code: "invalid_input", message: "Add at least one photo of a document." } };
  const result = await runImagesToPdf(input, { pageSize: "image", orientation: "auto", margin: "none" }, ctx);
  if (!result.ok) return result;
  return {
    ...result,
    stats: {
      ...result.stats,
      note: `${result.stats.itemsOut ?? input.length} scanned ${result.stats.itemsOut === 1 ? "page" : "pages"} added to PDF${result.stats.note?.includes("turned upright") ? "; sideways phone photos turned upright" : ""}`,
    },
  };
}