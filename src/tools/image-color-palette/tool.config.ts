import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Image Color Palette",
  slug: "image-color-palette",
  category: "Image Utilities",
  description: "List the main colours of a picture with their hex codes and how much of the picture each covers",
  tier: "free",
  keywords: ["color", "palette", "extract", "dominant", "hex", "image"],
  faq: [
    { q: "Is my picture uploaded?", a: "No. The picture is read and changed in your browser and never leaves your device." },
    { q: "How are the colours chosen?", a: "Every pixel is looked at, not a small copy. The colours are split into the number of groups you ask for, and each group is shown as its average colour with the share of the picture it covers." },
    { q: "Is each colour really in the picture?", a: "When the picture has no more colours than you asked for, each one is listed exactly. Otherwise each listed colour is the average of a group of similar colours and may not match any single pixel; the result line says which case applies." },
    { q: "Are see-through areas counted?", a: "Fully see-through pixels are left out, so the shares are of the visible picture." },
    { q: "Why does a photo give dull colours?", a: "A photo has thousands of slightly different colours, and averaging a group pulls it towards the middle. Ask for more colours to separate small bright areas." },
    { q: "Which picture types can I add?", a: "PNG, JPG, WebP, GIF and BMP. Only the first frame of an animated picture is used." },
  ],
  howToSteps: ["Add one picture", "Type how many colours you want, from 2 to 32", "Press Find colours, then read the list or download it as CSV"],
  related: ["image-color-quantizer", "color-code-converter", "image-histogram"],
  privacy: "local",
  input: { accept: ".png,.jpg,.jpeg,.webp,.gif,.bmp,image/png,image/jpeg,image/webp,image/gif,image/bmp", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 50 },
  output: { mime: "text/csv", fileName: "palette.csv" },
};

export default config;
