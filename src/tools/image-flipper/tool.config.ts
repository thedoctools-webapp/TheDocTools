import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Image Flipper",
  slug: "image-flipper",
  category: "Image Editing",
  description: "Mirror pictures left to right, top to bottom, or both",
  tier: "free",
  keywords: ["flip","mirror","horizontal","vertical","reverse","image"],
  faq: [
    { q: "Is my picture uploaded?", a: "No. The picture is read and changed in your browser and never leaves your device." },
    { q: "What is the difference between the three choices?", a: "Left to right mirrors the picture as in a mirror on the wall. Top to bottom mirrors it as in water. Both together is the same as turning the picture upside down." },
    { q: "Does flipping lower the quality?", a: "The flip moves each pixel to its new place without changing it. Saved as PNG the result is exact. Saved as JPG the picture is compressed again at quality 92, which loses a little detail." },
    { q: "Will text in the picture be readable?", a: "No. A mirrored picture shows text and logos in reverse." },
    { q: "Which file type is saved?", a: "By default a JPG stays a JPG (quality 92) and every other type is saved as PNG, which stores each pixel exactly. You can choose PNG or JPG yourself. JPG cannot hold see-through areas, so they become white. Camera details stored in the original file are not copied." },
    { q: "Which picture types can I add?", a: "PNG, JPG, WebP, GIF and BMP. Only the first frame of an animated GIF or WebP is used." },
  ],
  howToSteps: ["Add one or more pictures","Choose the direction and check the preview","Press Flip and download the result"],
  related: ["image-rotator","image-orientation-fixer","image-cropper"],
  privacy: "local",
  input: { accept: ".png,.jpg,.jpeg,.webp,.gif,.bmp,image/png,image/jpeg,image/webp,image/gif,image/bmp", multiple: true, minFiles: 1, maxFiles: 20, maxSizeMb: 50, batch: true },
  output: { mime: "image/png", fileName: "flipped.png", label: "JPG or PNG" },
};

export default config;
