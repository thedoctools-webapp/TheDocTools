import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Image Compressor",
  slug: "image-compressor",
  category: "Image Optimization",
  description: "Make JPG, PNG and WebP pictures smaller, keeping their type or changing it",
  tier: "free",
  keywords: ["compress", "image", "reduce", "size", "optimize", "jpg", "png", "webp"],
  faq: [
    { q: "Is my picture uploaded?", a: "No. The picture is read and changed in your browser and never leaves your device." },
    { q: "Which file type is saved?", a: "By default each picture keeps its type, read from its content. You can save everything as JPG, WebP or PNG instead." },
    { q: "What does quality mean?", a: "A number from 1 to 100 used for JPG and WebP. Lower makes a smaller file and loses more detail. PNG ignores it: a PNG is repacked without losing a pixel." },
    { q: "Can the result be larger than the original?", a: "Not when the file type stays the same. If these settings cannot make the picture smaller, you get the original back unchanged and the result line says so. Only when you ask for a different file type can the new file come out larger, and then both sizes are shown." },
    { q: "What happens to see-through areas?", a: "PNG and WebP keep them. JPG cannot hold them, so they are laid over white and the result line says so." },
    { q: "Can I make the picture smaller in pixels too?", a: "Yes. Type the longest side you want in pixels and the picture is scaled down to fit, keeping its shape. 0 keeps the size. A picture is never made larger." },
    { q: "Is the camera information kept?", a: "No. Camera details, location and other hidden information are not carried over, and a sideways photo is saved upright. If nothing could be made smaller and the original is returned, it is returned exactly as it was, hidden information included." },
    { q: "Which pictures are refused?", a: "Anything that is not a JPG, PNG or WebP by content, and animated pictures, because only their first frame would be kept." },
  ],
  howToSteps: ["Add up to 20 JPG, PNG or WebP pictures", "Choose the file type, the quality and, if you like, the longest side in pixels", "Press Compress and download the result"],
  related: ["jpg-compressor", "png-compressor", "webp-compressor"],
  privacy: "local",
  input: { accept: ".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp", multiple: true, minFiles: 1, maxFiles: 20, maxSizeMb: 50, batch: true },
  output: { mime: "image/jpeg", fileName: "compressed.jpg", label: "JPG, PNG or WebP" },
};

export default config;
