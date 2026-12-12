// Reads Apple HEIC and HEIF photos with libheif (WebAssembly), because Chrome,
// Edge and Firefox cannot open them. The library is loaded only when a HEIC file
// is actually read, and it runs in Node as well, so tests use real files.
import { InvalidImageInput, makeRaster, type Raster } from "./pixelImage";

/** 48-megapixel phone photos are 8064 x 6048, a little over the usual picture limit. */
export const MAX_HEIC_PIXELS = 50_000_000;

export interface HeicPicture { raster: Raster; /** Pictures stored in the file; the main one is the one returned. */ count: number }
export type HeicReader = (bytes: Uint8Array, name: string) => Promise<HeicPicture>;

interface HeifImage {
  get_width(): number; get_height(): number;
  is_primary?(): boolean; is_premultiplied_alpha?(): boolean;
  display(target: { data: Uint8ClampedArray; width: number; height: number }, done: (result: { data: Uint8ClampedArray } | null) => void): void;
  free?(): void;
}
interface HeifLibrary { HeifDecoder: new () => { decode(bytes: Uint8Array): HeifImage[] } }

let library: Promise<HeifLibrary> | null = null;
async function load(): Promise<HeifLibrary> {
  library ??= import("libheif-js/libheif-wasm/libheif-bundle.mjs").then((m) => m.default() as HeifLibrary | Promise<HeifLibrary>);
  try { return await library; } catch (e) { library = null; throw e; }
}

/** The library reports problems on the console; they are shown to the user as a message instead. */
function quietly<T>(work: () => T): T {
  const log = console.log;
  console.log = () => {};
  try { return work(); } finally { console.log = log; }
}

export const readHeic: HeicReader = async (bytes, name) => {
  const lib = await load();
  const images = quietly(() => new lib.HeifDecoder().decode(bytes));
  try {
    if (images.length === 0) throw new InvalidImageInput(`${name} could not be read as a HEIC photo. The file may be damaged or cut short.`);
    const main = images.find((image) => image.is_primary?.()) ?? images[0];
    const width = main.get_width(), height = main.get_height();
    if (width < 1 || height < 1) throw new InvalidImageInput(`${name} has no pixels.`);
    if (width * height > MAX_HEIC_PIXELS) throw new InvalidImageInput(`${name} is ${width} x ${height} pixels. This tool handles HEIC photos up to ${MAX_HEIC_PIXELS / 1_000_000} million pixels.`);
    const raster = makeRaster(width, height);
    const done = await new Promise<boolean>((resolve) => {
      const log = console.log;
      console.log = () => {};
      main.display({ data: raster.data, width, height }, (result) => { console.log = log; resolve(result !== null); });
    });
    if (!done) throw new InvalidImageInput(`${name} could not be decoded. It may be damaged, or use a HEIC feature this reader does not support.`);
    if (main.is_premultiplied_alpha?.()) {
      const d = raster.data;
      for (let i = 0; i < d.length; i += 4) { const a = d[i + 3]; if (a > 0 && a < 255) { d[i] = Math.min(255, Math.round((d[i] * 255) / a)); d[i + 1] = Math.min(255, Math.round((d[i + 1] * 255) / a)); d[i + 2] = Math.min(255, Math.round((d[i + 2] * 255) / a)); } }
    }
    return { raster, count: images.length };
  } finally {
    for (const image of images) image.free?.();
  }
};
