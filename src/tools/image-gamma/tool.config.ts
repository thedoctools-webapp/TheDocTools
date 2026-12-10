import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Gamma Adjuster",
  slug: "image-gamma",
  category: "Advanced Image",
  description: "Brighten or darken the middle tones of a picture without touching black and white",
  tier: "free",
  keywords: ["gamma","correction","brighten","darken","midtones","image"],
  faq: [
    { q: "Is my picture uploaded?", a: "No. The picture is read and changed in your browser and never leaves your device." },
    { q: "Which way does the number work?", a: "Above 1 brightens the middle tones, below 1 darkens them, and 1 changes nothing. Pure black and pure white always stay as they are." },
    { q: "What is the exact formula?", a: "Each red, green and blue value v (0 to 255) becomes 255 x (v / 255) raised to the power 1 / gamma, rounded to a whole number." },
    { q: "Why is the result a PNG?", a: "PNG stores every pixel exactly, so the result is not blurred by a second round of JPG compression. Camera details stored in the original file are not copied." },
    { q: "Which picture types can I add?", a: "PNG, JPG, WebP, GIF and BMP. Only the first frame of an animated GIF or WebP is used." },
  ],
  howToSteps: ["Add one or more pictures","Type a gamma value from 0.1 to 5","Press Adjust and download the result"],
  related: ["image-color-inverter","image-histogram","image-posterize"],
  privacy: "local",
  input: { accept: ".png,.jpg,.jpeg,.webp,.gif,.bmp,image/png,image/jpeg,image/webp,image/gif,image/bmp", multiple: true, minFiles: 1, maxFiles: 20, maxSizeMb: 50, batch: true },
  output: { mime: "image/png", fileName: "gamma.png" },
};

export default config;
