import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Adjust Contrast",
  slug: "adjust-contrast",
  category: "Image Editing",
  description: "Raise or lower the contrast of a picture by a percentage you type",
  tier: "free",
  keywords: ["contrast","tone","flat","punch","image","photo"],
  faq: [
    { q: "Is my picture uploaded?", a: "No. The picture is read and changed in your browser and never leaves your device." },
    { q: "What does the percentage mean?", a: "100 changes nothing. Above 100 pushes every colour value away from mid grey, making lights lighter and darks darker. Below 100 pulls them towards mid grey; 0 gives a flat grey picture." },
    { q: "Is the preview exact?", a: "The preview runs the same calculation on a small copy of your first picture. The saved file is made from the full-size picture, so fine detail can differ slightly." },
    { q: "Which file type is saved?", a: "By default a JPG stays a JPG (quality 92) and every other type is saved as PNG, which stores each pixel exactly. You can choose PNG or JPG yourself. JPG cannot hold see-through areas, so they become white. Camera details stored in the original file are not copied." },
    { q: "Which picture types can I add?", a: "PNG, JPG, WebP, GIF and BMP. Only the first frame of an animated GIF or WebP is used." },
  ],
  howToSteps: ["Add one or more pictures","Type the contrast and watch the preview","Press Adjust contrast and download the result"],
  related: ["adjust-brightness","image-gamma","image-histogram"],
  privacy: "local",
  input: { accept: ".png,.jpg,.jpeg,.webp,.gif,.bmp,image/png,image/jpeg,image/webp,image/gif,image/bmp", multiple: true, minFiles: 1, maxFiles: 20, maxSizeMb: 50, batch: true },
  output: { mime: "image/png", fileName: "contrast.png", label: "JPG or PNG" },
};

export default config;
