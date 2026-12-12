import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Image Cropper",
  slug: "image-cropper",
  category: "Image Editing",
  description: "Cut a picture down to a box you drag or type in pixels, with common shapes to pick from",
  tier: "free",
  keywords: ["crop image", "image cropper", "trim picture", "cut photo", "aspect ratio", "square crop"],
  faq: [
    { q: "Is my picture uploaded?", a: "No. The picture is read and changed in your browser and never leaves your device." },
    { q: "How do I set the box?", a: "Drag inside the box to move it and drag a corner to resize it, with a mouse or a finger. You can also type Left, Top, Width and Height in pixels, or move and resize the box with the arrow keys when it has focus (hold Shift to resize). The numbers are pixels of the full picture, not of the preview." },
    { q: "What do the shape buttons do?", a: "They set the largest centred box of that shape, such as 1:1 or 16:9, and keep the shape while you drag a corner. Free lets you drag any shape." },
    { q: "Is the part outside the box really gone?", a: "Yes. The saved file is built only from the pixels inside the box, and details stored in the original file, such as camera model and place, are not copied." },
    { q: "Does cropping lower the quality?", a: "The pixels inside the box are not changed. Saved as PNG the result is exact. Saved as JPG the picture is compressed again at quality 92, which loses a little detail." },
    { q: "What if the box does not fit?", a: "A box that reaches past an edge is refused with the reason and the picture's size, so you never get empty areas." },
    { q: "Which file type is saved?", a: "By default a JPG stays a JPG (quality 92) and every other type is saved as PNG, which stores each pixel exactly. You can choose PNG or JPG yourself. JPG cannot hold see-through areas, so they become white. Camera details stored in the original file are not copied." },
  ],
  howToSteps: ["Add a picture", "Drag the box or type its position and size, or pick a shape", "Press Crop and download the result"],
  related: ["image-resizer", "image-rotator", "image-border"],
  privacy: "local",
  input: {accept: ".png,.jpg,.jpeg,.webp,.gif,.bmp,image/png,image/jpeg,image/webp,image/gif,image/bmp", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 50},
  output: { mime: "image/png", fileName: "cropped.png", label: "JPG or PNG" },
};

export default config;
