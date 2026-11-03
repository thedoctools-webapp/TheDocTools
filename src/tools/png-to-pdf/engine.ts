// PNG to PDF is the same job as JPG to PDF; one engine serves both pages.
export { run } from "../jpg-to-pdf/engine";
export type { JpgToPdfOptions as PngToPdfOptions } from "../jpg-to-pdf/engine";
