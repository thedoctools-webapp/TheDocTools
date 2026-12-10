import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Image Color Inverter",
  slug: "image-color-inverter",
  category: "Image Effects",
  description: "Turn a picture into its negative, fully or partly",
  tier: "free",
  keywords: ["invert","negative","color","colour","image","photo"],
  faq: [
    { q: "Is my picture uploaded?", a: "No. The picture is read and changed in your browser and never leaves your device." },
    { q: "What does Strength do?", a: "100 gives a full negative. 50 turns every colour into the same mid grey. 0 changes nothing." },
    { q: "What happens to see-through areas?", a: "They stay exactly as see-through as they were. Only the colours change." },
    { q: "Why is the result a PNG?", a: "PNG stores every pixel exactly, so the result is not blurred by a second round of JPG compression. Camera details stored in the original file are not copied." },
    { q: "Which picture types can I add?", a: "PNG, JPG, WebP, GIF and BMP. Only the first frame of an animated GIF or WebP is used." },
  ],
  howToSteps: ["Add one or more pictures","Set the strength","Press Invert and download the result"],
  related: ["image-threshold","image-gamma","image-posterize"],
  privacy: "local",
  input: { accept: ".png,.jpg,.jpeg,.webp,.gif,.bmp,image/png,image/jpeg,image/webp,image/gif,image/bmp", multiple: true, minFiles: 1, maxFiles: 20, maxSizeMb: 50, batch: true },
  output: { mime: "image/png", fileName: "inverted.png" },
};

export default config;
