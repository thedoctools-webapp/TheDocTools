import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "BMP to PNG",
  slug: "bmp-to-png",
  category: "Image Conversion",
  description: "Save BMP bitmaps as PNG files with every pixel kept exactly",
  tier: "free",
  keywords: ["bmp","png","convert","image","bmp to png","picture"],
  faq: [
    { q: "Is my picture uploaded?", a: "No. The picture is read and changed in your browser and never leaves your device." },
    { q: "What if my file is not really a BMP?", a: "The tool reads the content of each file, not its name. A file of another type, even one named like a BMP, is refused with a message that says what it really is. Use Image Converter for other types." },
    { q: "Is anything lost?", a: "No pixel is changed: PNG stores each one exactly and is usually much smaller than the BMP." },
    { q: "Are camera details copied?", a: "No. Details stored in the original file, such as camera model, date and place, are not copied to the new file." },
  ],
  howToSteps: ["Add one or more BMP pictures","Press Convert","Download the PNG file, or a ZIP when you added several"],
  related: ["image-converter","jpg-to-png","webp-to-png"],
  privacy: "local",
  input: { accept: ".bmp,.dib,image/bmp,image/x-ms-bmp", multiple: true, minFiles: 1, maxFiles: 20, maxSizeMb: 50, batch: true },
  output: { mime: "image/png", fileName: "converted.png" },
};

export default config;
