import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Image Watermark Previewer",
  slug: "image-watermark-previewer",
  category: "Image Effects",
  description: "Put a line of text over a picture as a watermark: set its size, colour, opacity, position and angle, or repeat it across the whole picture",
  tier: "free",
  keywords: ["watermark","image","photo","text","copyright","overlay"],
  faq: [
    { q: "Is my picture uploaded?", a: "No. The picture is read and changed in your browser and never leaves your device." },
    { q: "How is the text size set?", a: "As a share of the picture's width, so the watermark looks the same on a small picture and a large one, and the preview matches the saved file." },
    { q: "Is the rest of the picture changed?", a: "No. Only the pixels the text covers change. With Like the original, a JPG is saved as a JPG again, which re-compresses it; choose PNG for an exact copy." },
    { q: "Can the watermark be removed afterwards?", a: "Not from the saved file: the text becomes part of the picture. Keep your original." },
    { q: "Which font is used?", a: "A bold sans-serif font from your device (Arial or Helvetica where available), so the letter shapes can differ slightly between devices." },
  ],
  howToSteps: ["Add one or more pictures","Type the watermark text and set size, colour, opacity, position and angle","Press Add watermark and download the result"],
  related: ["add-watermark","image-border","remove-image-metadata"],
  privacy: "local",
  input: {"accept":".png,.jpg,.jpeg,.webp,.gif,.bmp,image/png,image/jpeg,image/webp,image/gif,image/bmp","multiple":true,"minFiles":1,"maxFiles":20,"maxSizeMb":50,"batch":true},
  output: {"mime":"image/png","fileName":"watermarked.png","label":"JPG or PNG"},
};

export default config;
