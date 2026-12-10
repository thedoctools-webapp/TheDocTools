import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "WebP to JPG",
  slug: "webp-to-jpg",
  category: "Image Conversion",
  description: "Turn WebP pictures into JPG files that open everywhere",
  tier: "free",
  keywords: ["webp","jpg","convert","image","webp to jpg","picture"],
  faq: [
    { q: "Is my picture uploaded?", a: "No. The picture is read and changed in your browser and never leaves your device." },
    { q: "What if my file is not really a WebP?", a: "The tool reads the content of each file, not its name. A file of another type, even one named like a WebP, is refused with a message that says what it really is. Use Image Converter for other types." },
    { q: "What happens to see-through areas?", a: "JPG cannot hold them. They are laid over the background colour you type, white unless you change it. The result line says how many pixels were affected." },
    { q: "What does quality mean?", a: "A number from 1 to 100 passed to your browser's JPG writer. Higher keeps more detail and makes a larger file. JPG always loses some detail, even at 100." },
    { q: "What about animated WebP files?", a: "Only the first frame is converted, and the result line says so." },
    { q: "Are camera details copied?", a: "No. Details stored in the original file, such as camera model, date and place, are not copied to the new file." },
  ],
  howToSteps: ["Add one or more WebP pictures","Set the quality and background colour, then press Convert","Download the JPG file, or a ZIP when you added several"],
  related: ["image-converter","png-to-jpg","webp-to-png"],
  privacy: "local",
  input: { accept: ".webp,image/webp", multiple: true, minFiles: 1, maxFiles: 20, maxSizeMb: 50, batch: true },
  output: { mime: "image/jpeg", fileName: "converted.jpg" },
};

export default config;
