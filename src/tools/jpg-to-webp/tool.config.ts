import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "JPG to WebP",
  slug: "jpg-to-webp",
  category: "Image Conversion",
  description: "Save JPG pictures as WebP files with the quality you choose",
  tier: "free",
  keywords: ["jpg","webp","convert","image","jpg to webp","picture"],
  faq: [
    { q: "Is my picture uploaded?", a: "No. The picture is read and changed in your browser and never leaves your device." },
    { q: "What if my file is not really a JPG?", a: "The tool reads the content of each file, not its name. A file of another type, even one named like a JPG, is refused with a message that says what it really is. Use Image Converter for other types." },
    { q: "What does quality mean?", a: "A number from 1 to 100 passed to your browser's WebP writer. Higher keeps more detail and makes a larger file. Below 100 some detail is lost." },
    { q: "Is the WebP always smaller?", a: "No. The result line shows both sizes. A JPG that was already strongly compressed can come out larger, and converting never brings back detail the JPG had lost." },
    { q: "Does it work in every browser?", a: "The file is written by your browser. A browser that cannot write WebP is told apart and the tool stops with a message instead of saving another type under a WebP name." },
    { q: "Is a photo taken sideways turned upright?", a: "Yes. A turn note stored by the camera is applied, so the result looks the way the photo is meant to be seen." },
    { q: "Are camera details copied?", a: "No. Details stored in the original file, such as camera model, date and place, are not copied to the new file." },
  ],
  howToSteps: ["Add one or more JPG pictures","Set the quality, then press Convert","Download the WebP file, or a ZIP when you added several"],
  related: ["image-converter","jpg-to-png","png-to-webp"],
  privacy: "local",
  input: { accept: ".jpg,.jpeg,image/jpeg", multiple: true, minFiles: 1, maxFiles: 20, maxSizeMb: 50, batch: true },
  output: { mime: "image/webp", fileName: "converted.webp" },
};

export default config;
