import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Image Histogram",
  slug: "image-histogram",
  category: "Advanced Image",
  description: "Chart how many pixels a picture has at each brightness or colour strength",
  tier: "free",
  keywords: ["histogram","rgb","brightness","exposure","levels","image"],
  faq: [
    { q: "Is my picture uploaded?", a: "No. The picture is read and changed in your browser and never leaves your device." },
    { q: "How do I read the chart?", a: "Left is dark (0), right is bright (255). The taller a bar, the more pixels have that value. A pile at the far left or right means crushed shadows or blown highlights." },
    { q: "How are the bars scaled?", a: "The tallest bar of the channels shown fills the chart height and the others are drawn in proportion. Any value that occurs at all gets at least a one-pixel bar." },
    { q: "What is in the CSV?", a: "One row for each value from 0 to 255 with the exact pixel counts for red, green, blue and brightness." },
    { q: "Are see-through pixels counted?", a: "Fully see-through pixels are left out, because their colour cannot be seen. The result states how many were skipped." },
    { q: "Which picture types can I add?", a: "PNG, JPG, WebP, GIF and BMP. Only the first frame of an animated GIF or WebP is used." },
  ],
  howToSteps: ["Add one or more pictures","Choose what to chart and the file type","Press Make histogram and download the result"],
  related: ["image-channel-splitter","image-gamma","image-threshold"],
  privacy: "local",
  input: { accept: ".png,.jpg,.jpeg,.webp,.gif,.bmp,image/png,image/jpeg,image/webp,image/gif,image/bmp", multiple: true, minFiles: 1, maxFiles: 20, maxSizeMb: 50, batch: true },
  output: { mime: "image/png", fileName: "histogram.png" },
};

export default config;
