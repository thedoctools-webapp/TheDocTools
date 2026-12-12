import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Image Upscaler",
  slug: "image-upscaler",
  category: "Image Editing",
  description: "Make pictures 2, 3 or 4 times larger, smoothed with optional sharpening or as crisp blocks",
  tier: "free",
  keywords: ["upscale image", "enlarge image", "image upscaler", "2x", "4x", "bigger picture", "pixel art"],
  faq: [
    { q: "Is my picture uploaded?", a: "No. The picture is read and changed in your browser and never leaves your device." },
    { q: "Does this add detail or use AI?", a: "No. The new pixels are worked out from the ones next to them, so the picture gets larger but not more detailed. It cannot recover a blurry face or small text." },
    { q: "What is the difference between smooth and blocks?", a: "Smooth blends neighbouring pixels, which suits photos. Blocks repeats every pixel as a larger square without blending, which keeps pixel art and tiny icons crisp." },
    { q: "What does sharpen do?", a: "It makes edges stand out after smoothing, from 0 (off) to 200 percent. Flat areas do not change. High values put a light or dark line along strong edges. It is not used with blocks." },
    { q: "How large can the result be?", a: "At most 40 million pixels. A larger result is refused with the reason, so choose a smaller factor; the tool never quietly makes a smaller picture than the factor says." },
    { q: "Which file type is saved?", a: "By default a JPG stays a JPG (quality 92) and every other type is saved as PNG, which stores each pixel exactly. You can choose PNG or JPG yourself. JPG cannot hold see-through areas, so they become white. Camera details stored in the original file are not copied." },
  ],
  howToSteps: ["Add one or more pictures", "Choose 2, 3 or 4 times, smooth or blocks, and the sharpening, and check the preview", "Press Enlarge and download the result"],
  related: ["image-resizer", "sharpen-image", "image-compressor"],
  privacy: "local",
  input: {accept: ".png,.jpg,.jpeg,.webp,.gif,.bmp,image/png,image/jpeg,image/webp,image/gif,image/bmp", multiple: true, minFiles: 1, maxFiles: 20, maxSizeMb: 50, batch: true},
  output: { mime: "image/png", fileName: "enlarged.png", label: "JPG or PNG" },
};

export default config;
