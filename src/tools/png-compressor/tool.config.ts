import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "PNG Compressor",
  slug: "png-compressor",
  category: "Image Optimization",
  description: "Repack PNG pictures smaller without losing a pixel, or reduce their colours for more",
  tier: "free",
  keywords: ["png", "compress", "reduce", "size", "palette", "lossless"],
  faq: [
    { q: "Is my picture uploaded?", a: "No. The picture is read and changed in your browser and never leaves your device." },
    { q: "How can a PNG get smaller without losing anything?", a: "PNG can store the same pixels in several ways. The tool tries the compact ones: a palette when the picture has 256 colours or fewer, and otherwise the row packing that compresses best. Every visible pixel comes back exactly." },
    { q: "What does reducing colours do?", a: "It keeps only the number of colours you choose, from 2 to 256, and gives every pixel the nearest one. Graphics and screenshots often look the same and shrink a lot; photos show bands. If fewer colours would not make the file smaller, every colour is kept and the result line says so." },
    { q: "Are see-through areas kept?", a: "Yes. One detail: a fully see-through pixel is stored as plain see-through, without the colour hidden beneath it, which cannot be seen." },
    { q: "Can the result be larger than the original?", a: "Not when the file type stays the same. If these settings cannot make the picture smaller, you get the original back unchanged and the result line says so. Only when you ask for a different file type can the new file come out larger, and then both sizes are shown." },
    { q: "Can I make the picture smaller in pixels too?", a: "Yes. Type the longest side you want in pixels and the picture is scaled down to fit, keeping its shape. 0 keeps the size. A picture is never made larger." },
    { q: "Is hidden information kept?", a: "No. Text notes, dates and camera details stored in the PNG are not carried over. If nothing could be made smaller and the original is returned, it is returned exactly as it was." },
    { q: "What if my file is not really a PNG?", a: "The tool reads the content of each file, not its name. A file of another type is refused with a message that says what it really is. Use Image Compressor for JPG and WebP files." },
  ],
  howToSteps: ["Add up to 20 PNG pictures", "Keep every colour, or choose how many colours to keep", "Press Compress and download the result"],
  related: ["image-compressor", "image-color-quantizer", "jpg-compressor"],
  privacy: "local",
  input: { accept: ".png,image/png", multiple: true, minFiles: 1, maxFiles: 20, maxSizeMb: 50, batch: true },
  output: { mime: "image/png", fileName: "compressed.png" },
};

export default config;
