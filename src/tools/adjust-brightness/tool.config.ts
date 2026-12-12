import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Adjust Brightness",
  slug: "adjust-brightness",
  category: "Image Editing",
  description: "Make a picture lighter or darker by a percentage you type",
  tier: "free",
  keywords: ["brightness","lighten","darken","exposure","image","photo"],
  faq: [
    { q: "Is my picture uploaded?", a: "No. The picture is read and changed in your browser and never leaves your device." },
    { q: "What does the percentage mean?", a: "100 changes nothing. Every red, green and blue value is multiplied by the percentage, so 120 makes each 20% stronger and 50 halves them. Values that would pass full strength stay at full strength." },
    { q: "Why do bright areas lose detail when I go high?", a: "Values cannot go above full strength, so areas that were already bright all end up pure white. Use the Gamma Adjuster to lift the middle tones without that." },
    { q: "Is the preview exact?", a: "The preview runs the same calculation on a small copy of your first picture. The saved file is made from the full-size picture, so fine detail can differ slightly." },
    { q: "Which file type is saved?", a: "By default a JPG stays a JPG (quality 92) and every other type is saved as PNG, which stores each pixel exactly. You can choose PNG or JPG yourself. JPG cannot hold see-through areas, so they become white. Camera details stored in the original file are not copied." },
    { q: "Which picture types can I add?", a: "PNG, JPG, WebP, GIF and BMP. Only the first frame of an animated GIF or WebP is used." },
  ],
  howToSteps: ["Add one or more pictures","Type the brightness and watch the preview","Press Adjust brightness and download the result"],
  related: ["adjust-contrast","image-gamma","image-saturation"],
  privacy: "local",
  input: { accept: ".png,.jpg,.jpeg,.webp,.gif,.bmp,image/png,image/jpeg,image/webp,image/gif,image/bmp", multiple: true, minFiles: 1, maxFiles: 20, maxSizeMb: 50, batch: true },
  output: { mime: "image/png", fileName: "brightness.png", label: "JPG or PNG" },
};

export default config;
