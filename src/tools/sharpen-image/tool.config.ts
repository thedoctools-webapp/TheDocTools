import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Sharpen Image",
  slug: "sharpen-image",
  category: "Image Editing",
  description: "Make edges and fine detail crisper with an unsharp mask",
  tier: "free",
  keywords: ["sharpen","unsharp mask","crisp","detail","edges","image"],
  faq: [
    { q: "Is my picture uploaded?", a: "No. The picture is read and changed in your browser and never leaves your device." },
    { q: "How does it work?", a: "It is an unsharp mask: the picture is compared with a blurred copy of itself, and every pixel is pushed away from the blurred value. Edges gain contrast; flat areas do not change." },
    { q: "What do Amount and Radius do?", a: "Amount is how hard each pixel is pushed (100 adds the full difference). Radius is how wide the blurred copy is spread, in pixels: small values sharpen fine detail, larger values sharpen broad edges." },
    { q: "Can it fix an out-of-focus photo?", a: "No. It makes existing edges look crisper but cannot bring back detail the photo never recorded. High amounts add bright and dark halos and make grain more visible." },
    { q: "Is the preview exact?", a: "The preview runs the same calculation on a small copy of your first picture. The saved file is made from the full-size picture, so fine detail can differ slightly." },
    { q: "Which file type is saved?", a: "By default a JPG stays a JPG (quality 92) and every other type is saved as PNG, which stores each pixel exactly. You can choose PNG or JPG yourself. JPG cannot hold see-through areas, so they become white. Camera details stored in the original file are not copied." },
    { q: "Which picture types can I add?", a: "PNG, JPG, WebP, GIF and BMP. Only the first frame of an animated GIF or WebP is used." },
  ],
  howToSteps: ["Add one or more pictures","Type the amount and radius and watch the preview","Press Sharpen and download the result"],
  related: ["blur-image","adjust-contrast","image-edge-detector"],
  privacy: "local",
  input: { accept: ".png,.jpg,.jpeg,.webp,.gif,.bmp,image/png,image/jpeg,image/webp,image/gif,image/bmp", multiple: true, minFiles: 1, maxFiles: 20, maxSizeMb: 50, batch: true },
  output: { mime: "image/png", fileName: "sharpened.png", label: "JPG or PNG" },
};

export default config;
