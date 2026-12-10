import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Image Threshold",
  slug: "image-threshold",
  category: "Advanced Image",
  description: "Turn a picture into pure black and white at a brightness level you choose",
  tier: "free",
  keywords: ["threshold","binary","black and white","image","scan"],
  faq: [
    { q: "Is my picture uploaded?", a: "No. The picture is read and changed in your browser and never leaves your device." },
    { q: "How is brightness measured?", a: "Each pixel's brightness is 29.9% of its red, 58.7% of its green and 11.4% of its blue, on a scale from 0 to 255. Pixels at or above your level turn white; the rest turn black." },
    { q: "Which level should I use?", a: "128 is the middle. Raise it to get more black, lower it to get more white. The result tells you what share of the picture turned white." },
    { q: "What happens to see-through areas?", a: "They stay see-through." },
    { q: "Why is the result a PNG?", a: "PNG stores every pixel exactly, so the result is not blurred by a second round of JPG compression. Camera details stored in the original file are not copied." },
    { q: "Which picture types can I add?", a: "PNG, JPG, WebP, GIF and BMP. Only the first frame of an animated GIF or WebP is used." },
  ],
  howToSteps: ["Add one or more pictures","Type the brightness level","Press Apply threshold and download the result"],
  related: ["image-edge-detector","image-posterize","image-color-quantizer"],
  privacy: "local",
  input: { accept: ".png,.jpg,.jpeg,.webp,.gif,.bmp,image/png,image/jpeg,image/webp,image/gif,image/bmp", multiple: true, minFiles: 1, maxFiles: 20, maxSizeMb: 50, batch: true },
  output: { mime: "image/png", fileName: "threshold.png" },
};

export default config;
