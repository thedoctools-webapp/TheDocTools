import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "PNG to WebP",
  slug: "png-to-webp",
  category: "Image Conversion",
  description: "Save PNG pictures as WebP files, keeping see-through areas",
  tier: "free",
  keywords: ["png","webp","convert","image","png to webp","picture"],
  faq: [
    { q: "Is my picture uploaded?", a: "No. The picture is read and changed in your browser and never leaves your device." },
    { q: "What if my file is not really a PNG?", a: "The tool reads the content of each file, not its name. A file of another type, even one named like a PNG, is refused with a message that says what it really is. Use Image Converter for other types." },
    { q: "What does quality mean?", a: "A number from 1 to 100 passed to your browser's WebP writer. Higher keeps more detail and makes a larger file. Below 100 some detail is lost." },
    { q: "Is the WebP always smaller?", a: "No. The result line shows both sizes. Photos usually shrink a lot; simple graphics with few colours can come out larger than the PNG." },
    { q: "Does it work in every browser?", a: "The file is written by your browser. A browser that cannot write WebP is told apart and the tool stops with a message instead of saving another type under a WebP name." },
    { q: "Are see-through areas kept?", a: "Yes. WebP holds see-through areas and they are kept." },
    { q: "What about animated PNG files?", a: "Only the first frame is converted, and the result line says so." },
    { q: "Are camera details copied?", a: "No. Details stored in the original file, such as camera model, date and place, are not copied to the new file." },
  ],
  howToSteps: ["Add one or more PNG pictures","Set the quality, then press Convert","Download the WebP file, or a ZIP when you added several"],
  related: ["image-converter","png-to-jpg","jpg-to-webp"],
  privacy: "local",
  input: { accept: ".png,image/png", multiple: true, minFiles: 1, maxFiles: 20, maxSizeMb: 50, batch: true },
  output: { mime: "image/webp", fileName: "converted.webp" },
};

export default config;
