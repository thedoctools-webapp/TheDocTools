import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Posterize Image",
  slug: "image-posterize",
  category: "Advanced Image",
  description: "Give a picture a poster look by limiting each colour channel to a few levels",
  tier: "free",
  keywords: ["posterize","poster","levels","color","colour","image"],
  faq: [
    { q: "Is my picture uploaded?", a: "No. The picture is read and changed in your browser and never leaves your device." },
    { q: "What does Levels mean?", a: "Red, green and blue are each limited to that many evenly spaced strengths. With 2 levels every channel is either off or full, which gives at most 8 colours; with 4 levels at most 64." },
    { q: "How is this different from the Color Quantizer?", a: "Posterize uses the same fixed levels for every picture. The Color Quantizer picks the colours that suit the picture and lets you set their exact number." },
    { q: "Why is the result a PNG?", a: "PNG stores every pixel exactly, so the result is not blurred by a second round of JPG compression. Camera details stored in the original file are not copied." },
    { q: "Which picture types can I add?", a: "PNG, JPG, WebP, GIF and BMP. Only the first frame of an animated GIF or WebP is used." },
  ],
  howToSteps: ["Add one or more pictures","Type the number of levels","Press Posterize and download the result"],
  related: ["image-color-quantizer","image-threshold","image-color-inverter"],
  privacy: "local",
  input: { accept: ".png,.jpg,.jpeg,.webp,.gif,.bmp,image/png,image/jpeg,image/webp,image/gif,image/bmp", multiple: true, minFiles: 1, maxFiles: 20, maxSizeMb: 50, batch: true },
  output: { mime: "image/png", fileName: "posterized.png" },
};

export default config;
