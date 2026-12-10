import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "WebP Compressor",
  slug: "webp-compressor",
  category: "Image Optimization",
  description: "Save JPG, PNG and WebP pictures as smaller WebP files at the quality you type",
  tier: "free",
  keywords: ["webp", "compress", "reduce", "size", "convert"],
  faq: [
    { q: "Is my picture uploaded?", a: "No. The picture is read and changed in your browser and never leaves your device." },
    { q: "What does quality mean?", a: "A number from 1 to 100 passed to your browser's WebP writer. Lower makes a smaller file and loses more detail. Below 100 some detail is lost." },
    { q: "Can the result be larger than the original?", a: "A WebP that cannot be made smaller is returned unchanged. A JPG or PNG saved as WebP is usually smaller, but not always; both sizes are shown in the result line so you can decide." },
    { q: "Are see-through areas kept?", a: "Yes. WebP holds see-through areas." },
    { q: "Can I make the picture smaller in pixels too?", a: "Yes. Type the longest side you want in pixels and the picture is scaled down to fit, keeping its shape. 0 keeps the size. A picture is never made larger." },
    { q: "Is the camera information kept?", a: "No. Camera details, location and other hidden information are not carried over, and a sideways photo is saved upright. If nothing could be made smaller and the original is returned, it is returned exactly as it was, hidden information included." },
    { q: "Does it work in every browser?", a: "The file is written by your browser. A browser that cannot write WebP is told apart and the tool stops with a message instead of saving another type under a WebP name." },
    { q: "Are animated pictures supported?", a: "No. An animated WebP is refused, because only its first frame would be kept." },
  ],
  howToSteps: ["Add up to 20 JPG, PNG or WebP pictures", "Type the quality and, if you like, the longest side in pixels", "Press Compress and download the WebP files"],
  related: ["image-compressor", "jpg-to-webp", "png-to-webp"],
  privacy: "local",
  input: { accept: ".webp,.jpg,.jpeg,.png,image/webp,image/jpeg,image/png", multiple: true, minFiles: 1, maxFiles: 20, maxSizeMb: 50, batch: true },
  output: { mime: "image/webp", fileName: "compressed.webp" },
};

export default config;
