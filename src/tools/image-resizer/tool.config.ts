import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Image Resizer",
  slug: "image-resizer",
  category: "Image Editing",
  description: "Resize pictures to a size in pixels or by percent: fit inside, fill and trim, or stretch",
  tier: "free",
  keywords: ["resize image", "image resizer", "change picture size", "pixels", "percent", "social media size"],
  faq: [
    { q: "Is my picture uploaded?", a: "No. The picture is read and changed in your browser and never leaves your device." },
    { q: "What is the difference between fit, fill and stretch?", a: "Fit makes the picture as large as fits inside the width and height and keeps its shape, so one side may come out shorter. Fill makes the result exactly the width and height by scaling the picture until it covers the box and trimming the overflow evenly from both sides. Stretch forces the exact size and distorts the picture when the shape differs." },
    { q: "What do the size buttons do?", a: "They fill in a common width and height, such as 1080 x 1080 or 1920 x 1080, and switch to Fill so the result has exactly that size without being distorted. Sites change their recommended sizes, so check the current ones for where you post." },
    { q: "Can I make a picture larger?", a: "Yes, but enlarging adds no detail, so the result looks softer. The result line says when a picture was enlarged." },
    { q: "How is the picture made smaller?", a: "Each new pixel is the average of the pixels it covers, which keeps fine detail from flickering. See-through areas stay see-through." },
    { q: "What are the limits?", a: "A side can be 1 to 16,384 pixels and the result at most 40 million pixels. A setting outside that is refused with the reason, not adjusted." },
    { q: "Which file type is saved?", a: "By default a JPG stays a JPG (quality 92) and every other type is saved as PNG, which stores each pixel exactly. You can choose PNG or JPG yourself. JPG cannot hold see-through areas, so they become white. Camera details stored in the original file are not copied." },
  ],
  howToSteps: ["Add one or more pictures", "Choose fit, fill, stretch or percent, type the size or pick a common one, and check the preview", "Press Resize and download the result"],
  related: ["image-cropper", "image-compressor", "image-upscaler"],
  privacy: "local",
  input: {accept: ".png,.jpg,.jpeg,.webp,.gif,.bmp,image/png,image/jpeg,image/webp,image/gif,image/bmp", multiple: true, minFiles: 1, maxFiles: 20, maxSizeMb: 50, batch: true},
  output: { mime: "image/png", fileName: "resized.png", label: "JPG or PNG" },
};

export default config;
