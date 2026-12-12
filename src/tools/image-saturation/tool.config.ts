import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Image Saturation",
  slug: "image-saturation",
  category: "Image Editing",
  description: "Make the colours of a picture more vivid, more muted or fully grey",
  tier: "free",
  keywords: ["saturation","vivid","muted","grey","color","colour","image"],
  faq: [
    { q: "Is my picture uploaded?", a: "No. The picture is read and changed in your browser and never leaves your device." },
    { q: "What does the percentage mean?", a: "100 changes nothing, 0 removes all colour and leaves grey, and values above 100 make colours stronger." },
    { q: "Why do some colours stop changing at high values?", a: "A colour whose red, green or blue is already at zero or full strength cannot get any stronger." },
    { q: "Is the preview exact?", a: "The preview runs the same calculation on a small copy of your first picture. The saved file is made from the full-size picture, so fine detail can differ slightly." },
    { q: "Which file type is saved?", a: "By default a JPG stays a JPG (quality 92) and every other type is saved as PNG, which stores each pixel exactly. You can choose PNG or JPG yourself. JPG cannot hold see-through areas, so they become white. Camera details stored in the original file are not copied." },
    { q: "Which picture types can I add?", a: "PNG, JPG, WebP, GIF and BMP. Only the first frame of an animated GIF or WebP is used." },
  ],
  howToSteps: ["Add one or more pictures","Type the saturation and watch the preview","Press Adjust saturation and download the result"],
  related: ["image-filters","adjust-contrast","adjust-brightness"],
  privacy: "local",
  input: { accept: ".png,.jpg,.jpeg,.webp,.gif,.bmp,image/png,image/jpeg,image/webp,image/gif,image/bmp", multiple: true, minFiles: 1, maxFiles: 20, maxSizeMb: 50, batch: true },
  output: { mime: "image/png", fileName: "saturation.png", label: "JPG or PNG" },
};

export default config;
