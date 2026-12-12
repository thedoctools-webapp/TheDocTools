import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Blur Image",
  slug: "blur-image",
  category: "Image Editing",
  description: "Soften a whole picture with a blur strength you choose",
  tier: "free",
  keywords: ["blur","gaussian","soften","smooth","image","photo"],
  faq: [
    { q: "Is my picture uploaded?", a: "No. The picture is read and changed in your browser and never leaves your device." },
    { q: "What does the strength mean?", a: "It is the spread of the blur in pixels of the full-size picture. The same number looks stronger on a small picture than on a large one." },
    { q: "Is it a Gaussian blur?", a: "Strengths below 2 use a true Gaussian blur. Larger strengths use three averaging passes, a standard fast method whose result is very close to a Gaussian blur." },
    { q: "Is a blurred picture safe for hiding text or faces?", a: "Not reliably. Light blur can sometimes be read or reversed. To hide something, cover it with a solid shape or cut it out." },
    { q: "Is the preview exact?", a: "The preview runs the same calculation on a small copy of your first picture. The saved file is made from the full-size picture, so fine detail can differ slightly." },
    { q: "Which file type is saved?", a: "By default a JPG stays a JPG (quality 92) and every other type is saved as PNG, which stores each pixel exactly. You can choose PNG or JPG yourself. JPG cannot hold see-through areas, so they become white. Camera details stored in the original file are not copied." },
    { q: "Which picture types can I add?", a: "PNG, JPG, WebP, GIF and BMP. Only the first frame of an animated GIF or WebP is used." },
  ],
  howToSteps: ["Add one or more pictures","Type the strength and watch the preview","Press Blur and download the result"],
  related: ["image-background-blur","image-pixelate","sharpen-image"],
  privacy: "local",
  input: { accept: ".png,.jpg,.jpeg,.webp,.gif,.bmp,image/png,image/jpeg,image/webp,image/gif,image/bmp", multiple: true, minFiles: 1, maxFiles: 20, maxSizeMb: 50, batch: true },
  output: { mime: "image/png", fileName: "blurred.png", label: "JPG or PNG" },
};

export default config;
