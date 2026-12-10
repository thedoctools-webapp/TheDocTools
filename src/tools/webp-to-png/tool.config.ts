import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "WebP to PNG",
  slug: "webp-to-png",
  category: "Image Conversion",
  description: "Save WebP pictures as PNG files, keeping see-through areas",
  tier: "free",
  keywords: ["webp","png","convert","image","webp to png","picture"],
  faq: [
    { q: "Is my picture uploaded?", a: "No. The picture is read and changed in your browser and never leaves your device." },
    { q: "What if my file is not really a WebP?", a: "The tool reads the content of each file, not its name. A file of another type, even one named like a WebP, is refused with a message that says what it really is. Use Image Converter for other types." },
    { q: "Are see-through areas kept?", a: "Yes. PNG holds see-through areas and they are kept. The PNG is usually larger than the WebP." },
    { q: "What about animated WebP files?", a: "Only the first frame is converted, and the result line says so." },
    { q: "Are camera details copied?", a: "No. Details stored in the original file, such as camera model, date and place, are not copied to the new file." },
  ],
  howToSteps: ["Add one or more WebP pictures","Press Convert","Download the PNG file, or a ZIP when you added several"],
  related: ["image-converter","jpg-to-png","webp-to-jpg"],
  privacy: "local",
  input: { accept: ".webp,image/webp", multiple: true, minFiles: 1, maxFiles: 20, maxSizeMb: 50, batch: true },
  output: { mime: "image/png", fileName: "converted.png" },
};

export default config;
