import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Color Quantizer",
  slug: "image-color-quantizer",
  category: "Advanced Image",
  description: "Reduce a picture to an exact number of colours chosen to suit it",
  tier: "free",
  keywords: ["quantize","reduce colors","palette","colour","median cut","image"],
  faq: [
    { q: "Is my picture uploaded?", a: "No. The picture is read and changed in your browser and never leaves your device." },
    { q: "How are the colours chosen?", a: "By median cut: the picture's colours are sorted into groups of similar colour, each holding about the same number of pixels, and every group becomes its average colour." },
    { q: "Will I get exactly the number I typed?", a: "You get at most that many, and the result states how many were used. A picture that already has no more colours than you asked for is saved unchanged." },
    { q: "Is dithering applied?", a: "No. Each pixel takes the colour of its group, so flat areas stay flat and gradients show bands." },
    { q: "What happens to see-through areas?", a: "Transparency is kept as it is; only the colours are reduced." },
    { q: "Why is the result a PNG?", a: "PNG stores every pixel exactly, so the result is not blurred by a second round of JPG compression. Camera details stored in the original file are not copied." },
    { q: "Which picture types can I add?", a: "PNG, JPG, WebP, GIF and BMP. Only the first frame of an animated GIF or WebP is used." },
  ],
  howToSteps: ["Add one or more pictures","Type the number of colours","Press Reduce colours and download the result"],
  related: ["image-posterize","image-color-palette","image-threshold"],
  privacy: "local",
  input: { accept: ".png,.jpg,.jpeg,.webp,.gif,.bmp,image/png,image/jpeg,image/webp,image/gif,image/bmp", multiple: true, minFiles: 1, maxFiles: 20, maxSizeMb: 50, batch: true },
  output: { mime: "image/png", fileName: "quantized.png" },
};

export default config;
