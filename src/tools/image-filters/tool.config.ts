import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Image Filters",
  slug: "image-filters",
  category: "Image Editing",
  description: "Give pictures a grey, sepia, vintage or strong black and white look",
  tier: "free",
  keywords: ["filter","grayscale","greyscale","sepia","vintage","black and white","image"],
  faq: [
    { q: "Is my picture uploaded?", a: "No. The picture is read and changed in your browser and never leaves your device." },
    { q: "What does each filter do?", a: "Greyscale turns every colour into the grey of the same brightness. Sepia gives a warm brown tone. Vintage mixes half sepia with slightly lower contrast, brightness and saturation. Black and white is greyscale with contrast raised to 120%." },
    { q: "Is Black and white only two colours?", a: "No, it keeps all shades of grey. For pure black and white use Image Threshold." },
    { q: "Is the preview exact?", a: "The preview runs the same calculation on a small copy of your first picture. The saved file is made from the full-size picture, so fine detail can differ slightly." },
    { q: "Which file type is saved?", a: "By default a JPG stays a JPG (quality 92) and every other type is saved as PNG, which stores each pixel exactly. You can choose PNG or JPG yourself. JPG cannot hold see-through areas, so they become white. Camera details stored in the original file are not copied." },
    { q: "Which picture types can I add?", a: "PNG, JPG, WebP, GIF and BMP. Only the first frame of an animated GIF or WebP is used." },
  ],
  howToSteps: ["Add one or more pictures","Pick a filter and watch the preview","Press Apply filter and download the result"],
  related: ["image-saturation","image-threshold","image-color-inverter"],
  privacy: "local",
  input: { accept: ".png,.jpg,.jpeg,.webp,.gif,.bmp,image/png,image/jpeg,image/webp,image/gif,image/bmp", multiple: true, minFiles: 1, maxFiles: 20, maxSizeMb: 50, batch: true },
  output: { mime: "image/png", fileName: "filtered.png", label: "JPG or PNG" },
};

export default config;
