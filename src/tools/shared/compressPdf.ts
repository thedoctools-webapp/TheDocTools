import type { EngineContext, EngineResult, FileInput } from "../types";
import { throwIfAborted } from "../types";

export type CompressionPreset = "web" | "balanced" | "print";

export interface CompressPdfOptions {
  preset: CompressionPreset;
}

export interface CompressionPage {
  widthPt: number;
  heightPt: number;
  renderJpeg(dpi: number, quality: number): Promise<Uint8Array>;
}

export interface CompressionDocument {
  pageCount: number;
  page(number: number): Promise<CompressionPage>;
  close(): Promise<void> | void;
}

export interface CompressionRenderer {
  open(bytes: Uint8Array): Promise<CompressionDocument | { needsPassword: true }>;
}

export const COMPRESSION_PRESETS: Record<CompressionPreset, { dpi: number; quality: number }> = {
  web: { dpi: 96, quality: 0.55 },
  balanced: { dpi: 144, quality: 0.72 },
  print: { dpi: 220, quality: 0.84 },
};

export const MAX_COMPRESSION_PAGES = 500;
export const MAX_COMPRESSION_OUTPUT_BYTES = 250 * 1024 * 1024;

/** Re-encodes every PDF page as JPEG; vector/text content is intentionally not preserved. */
export async function runCompressPdf(
  input: FileInput[],
  options: CompressPdfOptions,
  ctx: EngineContext,
  renderer?: CompressionRenderer,
): Promise<EngineResult> {
  if (input.length !== 1) return { ok: false, error: { code: "invalid_input", message: "Process one PDF at a time." } };
  const [file] = input;
  let doc: CompressionDocument | undefined;

  try {
    const { PDFDocument } = await import("pdf-lib");
    let preflight;
    try {
      preflight = await PDFDocument.load(file.bytes, { updateMetadata: false });
    } catch (error) {
      const locked = /encrypt|password/i.test(String((error as Error)?.message ?? error));
      return { ok: false, error: { code: "invalid_input", message: locked ? `"${file.name}" is locked. Remove its password with Unlock PDF before compressing.` : `"${file.name}" could not be read safely. It may be damaged or unsupported.` } };
    }
    const { hasExistingSignatureOrCertification } = await import("./pdfSignatureSafety");
    if (hasExistingSignatureOrCertification(preflight, await import("pdf-lib"))) {
      return { ok: false, error: { code: "invalid_input", message: `"${file.name}" contains saved signature data. Compression would invalidate it, so no changes were made.` } };
    }

    const activeRenderer = renderer ?? (await import("./compressPdfBrowser")).browserCompressionRenderer;
    ctx.onProgress(5, `Opening ${file.name}`);
    let opened: Awaited<ReturnType<CompressionRenderer["open"]>>;
    try {
      opened = await activeRenderer.open(file.bytes);
    } catch (error) {
      const message = String((error as Error)?.message ?? error);
      const locked = /password|encrypted/i.test(message) || (error as { name?: string })?.name === "PasswordException";
      return { ok: false, error: { code: "invalid_input", message: locked ? `"${file.name}" is locked. Remove its password with Unlock PDF before compressing.` : `"${file.name}" could not be read. It may be damaged.` } };
    }
    if ("needsPassword" in opened) {
      return { ok: false, error: { code: "invalid_input", message: `"${file.name}" is locked. Remove its password with Unlock PDF before compressing.` } };
    }

    doc = opened;
    if (doc.pageCount < 1) return { ok: false, error: { code: "invalid_input", message: "This PDF has no readable pages." } };
    if (doc.pageCount > MAX_COMPRESSION_PAGES) {
      return { ok: false, error: { code: "invalid_input", message: `This PDF has ${doc.pageCount} pages. Compress up to ${MAX_COMPRESSION_PAGES} pages at a time.` } };
    }

    const preset = COMPRESSION_PRESETS[options.preset] ?? COMPRESSION_PRESETS.balanced;
    const output = await PDFDocument.create();
    let imageBytes = 0;

    for (let index = 1; index <= doc.pageCount; index++) {
      throwIfAborted(ctx.signal);
      ctx.onProgress(5 + Math.round(((index - 1) / doc.pageCount) * 85), `Compressing page ${index} of ${doc.pageCount}`);
      const page = await doc.page(index);
      const jpg = await page.renderJpeg(preset.dpi, preset.quality);
      imageBytes += jpg.byteLength;
      if (imageBytes > MAX_COMPRESSION_OUTPUT_BYTES) {
        return { ok: false, error: { code: "invalid_input", message: "The compressed pages exceed the safe memory limit. Try fewer pages or the Web preset." } };
      }
      const image = await output.embedJpg(jpg);
      const target = output.addPage([page.widthPt, page.heightPt]);
      target.drawImage(image, { x: 0, y: 0, width: page.widthPt, height: page.heightPt });
    }

    throwIfAborted(ctx.signal);
    const compressed = await output.save({ useObjectStreams: true });
    const usedCompression = compressed.byteLength < file.bytes.byteLength;
    const data = usedCompression ? compressed : file.bytes.slice();
    const note = usedCompression
      ? "Pages were rebuilt as JPEG images, so text is not searchable; forms, links, bookmarks, document metadata, and vector detail are not retained."
      : "The compressed version was not smaller, so the original PDF was kept unchanged.";
    ctx.onProgress(100, "Done");
    return {
      ok: true,
      data,
      stats: { bytesIn: file.bytes.byteLength, bytesOut: data.byteLength, itemsIn: 1, note },
    };
  } catch (error) {
    if ((error as Error)?.name === "AbortError") return { ok: false, error: { code: "cancelled", message: "Cancelled" } };
    ctx.logger.error("PDF compression failed", error);
    return { ok: false, error: { code: "processing_failed", message: "Compression failed. Try a smaller PDF or another preset." } };
  } finally {
    try { await doc?.close(); } catch { /* the renderer may already have closed */ }
  }
}