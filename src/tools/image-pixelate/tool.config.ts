import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Image Pixelate",
  slug: "image-pixelate",
  category: "Image Editing",
  description: "Turn a picture into large square blocks of a size you choose",
  tier: "free",
  keywords: ["pixelate","mosaic","blocks","pixel","censor","image"],
  faq: [
    { q: "Is my picture uploaded?", a: "No. The picture is read and changed in your browser and never leaves your device." },
    { q: "What does the block size mean?", a: "The picture is divided into squares that many pixels wide, counted from the top left, and each square is filled with the average colour of the pixels it covers." },
    { q: "Does it pixelate only part of the picture?", a: "No, the whole picture. To hide one area, crop or cover it instead." },
    { q: "Is pixelation safe for hiding text or faces?", a: "Only with large blocks, and not reliably. Small blocks can leave text guessable. To hide something for certain, cover it with a solid shape." },
    { q: "Is the preview exact?", a: "The preview runs the same calculation on a small copy of your first picture. The saved file is made from the full-size picture, so fine detail can differ slightly." },
    { q: "Which file type is saved?", a: "By default a JPG stays a JPG (quality 92) and every other type is saved as PNG, which stores each pixel exactly. You can choose PNG or JPG yourself. JPG cannot hold see-through areas, so they become white. Camera details stored in the original file are not copied." },
    { q: "Which picture types can I add?", a: "PNG, JPG, WebP, GIF and BMP. Only the first frame of an animated GIF or WebP is used." },
  ],
  howToSteps: ["Add one or more pictures","Type the block size and watch the preview","Press Pixelate and download the result"],
  related: ["blur-image","image-posterize","image-color-quantizer"],
  privacy: "local",
  input: { accept: ".png,.jpg,.jpeg,.webp,.gif,.bmp,image/png,image/jpeg,image/webp,image/gif,image/bmp", multiple: true, minFiles: 1, maxFiles: 20, maxSizeMb: 50, batch: true },
  output: { mime: "image/png", fileName: "pixelated.png", label: "JPG or PNG" },
};

export default config;
