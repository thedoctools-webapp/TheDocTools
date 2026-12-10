// Makes Word and PowerPoint files smaller by repacking the pictures inside them.
// Each picture keeps its name and its type, so every link from the document to its pictures stays valid.
// (Turning a PNG into a JPG under a new name, without rewriting those links, leaves the document with missing pictures.)
import type { EngineContext, EngineResult, FileInput } from "../types";
import { throwIfAborted } from "../types";
import { InvalidImageInput, fitWithin, numberBetween, shrink, type PixelCodec } from "./pixelImage";
import { sniffPicture } from "./pictureSniff";
import { encodePng } from "./pngWrite";
import { savingText, sizeText } from "./compressPicture";
import { sniffWorkbook } from "./workbook";

export interface OfficeCompressOptions { quality: number; maxSide: number }
export interface OfficeKind { label: string; main: string; media: string; ending: string; mime: string; old: string }

export const WORD: OfficeKind = { label: "Word document", main: "word/document.xml", media: "word/media/", ending: "docx", mime: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", old: ".doc" };
export const POWERPOINT: OfficeKind = { label: "PowerPoint presentation", main: "ppt/presentation.xml", media: "ppt/media/", ending: "pptx", mime: "application/vnd.openxmlformats-officedocument.presentationml.presentation", old: ".ppt" };
const OTHERS: [string, string][] = [["word/document.xml", "a Word document"], ["ppt/presentation.xml", "a PowerPoint presentation"], ["xl/workbook.xml", "an Excel workbook"]];

export async function runOfficeCompress(input: FileInput[], options: OfficeCompressOptions, ctx: EngineContext, kind: OfficeKind, codec?: PixelCodec): Promise<EngineResult> {
  try {
    if (input.length !== 1) return { ok: false, error: { code: "invalid_input", message: "Add one file." } };
    const file = input[0];
    const quality = numberBetween(options.quality, 1, 100, "Picture quality");
    const maxSide = options.maxSide === 0 ? 0 : numberBetween(options.maxSide, 16, 20000, "Longest side");
    const container = sniffWorkbook(file.bytes);
    if (container === "compound") throw new InvalidImageInput(`${file.name} is in the old ${kind.old} format or is protected with a password. Save it as .${kind.ending} without a password first.`);
    if (container !== "zip") throw new InvalidImageInput(`${file.name} is not a ${kind.label}, whatever its name says.`);
    ctx.onProgress(5, `Opening ${file.name}`);
    const { default: JSZip } = await import("jszip");
    let zip: InstanceType<typeof JSZip>;
    try { zip = await JSZip.loadAsync(file.bytes); }
    catch { return { ok: false, error: { code: "processing_failed", message: `${file.name} could not be opened. It may be damaged.` } }; }
    if (!zip.file(kind.main)) {
      const other = OTHERS.find(([path]) => zip.file(path));
      throw new InvalidImageInput(`${file.name} is ${other ? other[1] : "another kind of file"}, not a ${kind.label}.`);
    }
    const media = Object.keys(zip.files).filter((name) => name.startsWith(kind.media) && !zip.files[name].dir);
    const io = media.length ? codec ?? (await import("./pixelImageBrowser")).browserCodec : undefined;
    let smaller = 0, pictures = 0;
    for (let i = 0; i < media.length; i++) {
      throwIfAborted(ctx.signal);
      ctx.onProgress(10 + Math.round((75 * i) / media.length), `Picture ${i + 1} of ${media.length}`);
      const name = media[i], bytes = await zip.files[name].async("uint8array"), found = sniffPicture(bytes);
      if (found.type !== "jpeg" && found.type !== "png") continue;
      pictures++;
      // A photo stored sideways with a turn marker is left alone: rewriting it could change which way up it shows.
      if (found.animated || (found.orientation && found.orientation > 1)) continue;
      try {
        let raster = await io!.decode(bytes, name);
        const fit = fitWithin(raster.width, raster.height, maxSide);
        if (fit.width !== raster.width || fit.height !== raster.height) raster = shrink(raster, fit.width, fit.height);
        const packed = found.type === "jpeg" ? await io!.encode(raster, "image/jpeg", quality / 100) : (await encodePng(raster)).bytes;
        if (packed.byteLength < bytes.byteLength) { zip.file(name, packed); smaller++; }
      } catch (e) {
        if ((e as Error)?.name === "AbortError") throw e;
        ctx.logger.warn("picture left as it was", { name });
      }
    }
    throwIfAborted(ctx.signal);
    ctx.onProgress(88, "Packing the file");
    const packedFile = await zip.generateAsync({ type: "uint8array", compression: "DEFLATE", compressionOptions: { level: 9 } });
    const before = file.bytes.byteLength;
    ctx.onProgress(100, "Done");
    const found = pictures === 0 ? "it holds no JPG or PNG pictures" : `${smaller} of ${pictures} ${pictures === 1 ? "picture" : "pictures"} made smaller`;
    if (packedFile.byteLength >= before) {
      const note = `${file.name}: ${sizeText(before)}; ${found}. It could not be made smaller with these settings, so the original is returned unchanged`;
      return { ok: true, data: file.bytes, files: [{ name: file.name, data: file.bytes, mime: kind.mime }], stats: { bytesIn: before, bytesOut: before, itemsIn: 1, itemsOut: 1, note } };
    }
    const note = `${sizeText(before)} to ${sizeText(packedFile.byteLength)} (${savingText(before, packedFile.byteLength)}), ${found}. Text, layout and picture names are untouched`;
    return { ok: true, data: packedFile, files: [{ name: `${file.name.replace(/\.[^./\\]+$/, "")}-compressed.${kind.ending}`, data: packedFile, mime: kind.mime }], stats: { bytesIn: before, bytesOut: packedFile.byteLength, itemsIn: 1, itemsOut: 1, note } };
  } catch (e) {
    if ((e as Error)?.name === "AbortError") return { ok: false, error: { code: "cancelled", message: "Cancelled. Nothing was saved." } };
    if (e instanceof InvalidImageInput) return { ok: false, error: { code: "invalid_input", message: e.message } };
    ctx.logger.error("office compress failed", e);
    return { ok: false, error: { code: "processing_failed", message: "The file could not be compressed. Please try again." } };
  }
}
