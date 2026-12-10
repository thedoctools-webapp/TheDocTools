import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Image Transparency Checker",
  slug: "image-transparency-checker",
  category: "Image Effects",
  description: "Count the fully and partly see-through pixels in a picture and find the area that holds everything visible",
  tier: "free",
  keywords: ["transparency","alpha","transparent","see-through","png","check"],
  faq: [
    { q: "Is my picture uploaded?", a: "No. The file is read in your browser and never leaves your device." },
    { q: "What counts as see-through?", a: "A pixel with opacity 0 is fully see-through. A pixel with opacity from 1 to 254 out of 255 is partly see-through, as on soft edges and shadows. Both are counted separately." },
    { q: "My picture has a white background. Is that see-through?", a: "No. White is a colour. Only pixels stored with opacity below full count, however the picture looks on a white page." },
    { q: "Why does a JPG never have see-through areas?", a: "The JPG file type has no way to store opacity. The report names the real type of your file, read from its content." },
    { q: "What is the area that holds everything visible?", a: "The smallest rectangle around all pixels that are not fully see-through. It tells you how far the picture could be cropped without cutting anything visible." },
    { q: "What about animated files?", a: "Only the first frame is checked." },
  ],
  howToSteps: ["Add one picture","Press Check transparency","Read the counts on screen or download them as CSV"],
  related: ["remove-background","image-channel-splitter","image-format-detector"],
  privacy: "local",
  input: { accept: ".png,.webp,.gif,.jpg,.jpeg,.bmp,image/png,image/webp,image/gif,image/jpeg,image/bmp", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 50 },
  output: { mime: "text/csv", fileName: "transparency.csv" },
};

export default config;
