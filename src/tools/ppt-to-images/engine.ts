// Saves the pictures stored inside a presentation. It does not draw slides: a slide's text and shapes are not pictures.
import type { EngineContext, EngineResult, FileInput } from "../types";
import { throwIfAborted } from "../types";
import { InvalidOfficeInput, POWERPOINT, officeFailure, openOffice, partRelationships, relKind, resolveTarget } from "../shared/officeParts";
import { hiddenSlides, readSlides } from "../shared/slideDeck";
import { flatten, type PixelCodec } from "../shared/pixelImage";
import { nameEnding, sniffPicture, type PictureType } from "../shared/pictureSniff";
import { encodePng } from "../shared/pngWrite";

export interface Options { where: "slides" | "all"; saveAs: "original" | "png" | "jpg" }

const ENDING: Partial<Record<PictureType, string>> = { png: "png", jpeg: "jpg", gif: "gif", bmp: "bmp", webp: "webp", tiff: "tif", svg: "svg", ico: "ico", heic: "heic", avif: "avif" };
const CONVERTIBLE = new Set<PictureType>(["png", "jpeg", "gif", "bmp", "webp"]);
const NOT_PICTURES = new Set(["mp4", "m4v", "mov", "wmv", "avi", "mpg", "mpeg", "mp3", "wav", "m4a", "wma", "aac", "bin", "xml", "rels"]);

export async function run(input: FileInput[], options: Options, ctx: EngineContext, codec?: PixelCodec): Promise<EngineResult> {
  try {
    if (input.length !== 1) throw new InvalidOfficeInput("Add one file.");
    if (!["original", "png", "jpg"].includes(options.saveAs) || !["slides", "all"].includes(options.where)) throw new InvalidOfficeInput("Choose which pictures to save and in which type.");
    const file = input[0];
    ctx.onProgress(5, `Opening ${file.name}`);
    const pkg = await openOffice(file, POWERPOINT);
    const slides = readSlides(pkg);
    const digits = String(slides.length).length;
    const found: { part: string; stem: string }[] = [];
    const taken = new Set<string>();
    const fromHidden = new Set<number>();
    slides.forEach((slide, i) => {
      let k = 0;
      for (const r of partRelationships(pkg, slide.part)) {
        if (r.external || relKind(r) !== "image") continue;
        const part = resolveTarget(slide.part, r.target);
        if (!pkg.has(part) || taken.has(part)) continue;
        if (slide.hidden) fromHidden.add(i + 1);
        taken.add(part); found.push({ part, stem: `slide-${String(i + 1).padStart(digits, "0")}-picture-${++k}` });
      }
    });
    const onSlides = found.length;
    if (options.where === "all") {
      let k = 0;
      for (const part of [...pkg.keys()].filter((p) => p.startsWith(POWERPOINT.media)).sort((a, b) => a.localeCompare(b, "en", { numeric: true }))) {
        if (taken.has(part) || NOT_PICTURES.has(nameEnding(part))) continue;
        taken.add(part); found.push({ part, stem: `other-picture-${++k}` });
      }
    }
    if (!found.length) {
      throw new InvalidOfficeInput(options.where === "all"
        ? `${file.name} has no pictures stored in it. Text, shapes and charts are not pictures; to get whole slides as pictures, save the presentation as PDF and use PDF to JPG.`
        : `${file.name} has no pictures on its slides. Pictures in the slide design are found with "Every picture in the file". Text, shapes and charts are not pictures.`);
    }
    const io = options.saveAs === "original" ? undefined : codec ?? (await import("../shared/pixelImageBrowser")).browserCodec;
    const files: { name: string; data: Uint8Array; mime?: string }[] = [];
    let converted = 0, asStored = 0;
    for (let i = 0; i < found.length; i++) {
      throwIfAborted(ctx.signal);
      ctx.onProgress(10 + Math.round((85 * i) / found.length), `Picture ${i + 1} of ${found.length}`);
      const { part, stem } = found[i], bytes = pkg.get(part)!, type = sniffPicture(bytes).type;
      let data = bytes, ending = ENDING[type] ?? (nameEnding(part) || "bin");
      const target = options.saveAs === "png" ? "png" : options.saveAs === "jpg" ? "jpeg" : type;
      if (io && target !== type) {
        if (CONVERTIBLE.has(type)) {
          try {
            const raster = await io.decode(bytes, part);
            data = options.saveAs === "png" ? (await encodePng(raster)).bytes : await io.encode(flatten(raster, { r: 255, g: 255, b: 255 }).raster, "image/jpeg", 0.92);
            ending = options.saveAs; converted++;
          } catch (e) {
            if ((e as Error)?.name === "AbortError") throw e;
            asStored++;
          }
        } else asStored++;
      }
      files.push({ name: `${stem}.${ending}`, data });
    }
    ctx.onProgress(100, "Done");
    const others = found.length - onSlides;
    const parts = [`${found.length} ${found.length === 1 ? "picture" : "pictures"}`, `${onSlides} on slides${others ? `, ${others} from the slide design or notes` : ""}`];
    if (fromHidden.size) parts.push(`some come from ${hiddenSlides([...fromHidden])}`);
    if (options.saveAs === "original") parts.push("saved exactly as stored");
    else parts.push(`${converted} converted to ${options.saveAs.toUpperCase()}${asStored ? `, ${asStored} kept as stored because this browser cannot read that type` : ""}`);
    const bytesOut = files.reduce((n, f) => n + f.data.byteLength, 0);
    return { ok: true, data: files[0].data, files: files.map((f) => ({ ...f, mime: f.mime ?? mimeOf(f.name) })), stats: { bytesIn: file.bytes.byteLength, bytesOut, itemsIn: 1, itemsOut: files.length, note: parts.join("; ") } };
  } catch (e) { return officeFailure(e, ctx, "The pictures could not be saved. Please try again."); }
}

const MIMES: Record<string, string> = { png: "image/png", jpg: "image/jpeg", gif: "image/gif", bmp: "image/bmp", webp: "image/webp", tif: "image/tiff", svg: "image/svg+xml", ico: "image/x-icon", emf: "image/emf", wmf: "image/wmf" };
const mimeOf = (name: string) => MIMES[nameEnding(name)] ?? "application/octet-stream";
