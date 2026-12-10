import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Image Edge Detector",
  slug: "image-edge-detector",
  category: "Image Effects",
  description: "Find the outlines in a picture with the Sobel method",
  tier: "free",
  keywords: ["edge","detect","sobel","outline","lines","image"],
  faq: [
    { q: "Is my picture uploaded?", a: "No. The picture is read and changed in your browser and never leaves your device." },
    { q: "What does the tool measure?", a: "For every pixel it compares the brightness of its eight neighbours with the Sobel method. A big difference means an edge." },
    { q: "What is the difference between Lines and Strength?", a: "Lines marks every pixel whose edge strength is above your level, giving a clean two-tone drawing. Strength shows the strength itself as a shade of grey, capped at 255." },
    { q: "What does the level do?", a: "It is used only for Lines. A lower level marks fainter edges and more noise; a higher level keeps only strong outlines. Strength values run from 0 to about 1,440." },
    { q: "Is the picture's border marked as an edge?", a: "No. Pixels on the border are compared with themselves, and see-through areas are treated as white." },
    { q: "Why is the result a PNG?", a: "PNG stores every pixel exactly, so the result is not blurred by a second round of JPG compression. Camera details stored in the original file are not copied." },
    { q: "Which picture types can I add?", a: "PNG, JPG, WebP, GIF and BMP. Only the first frame of an animated GIF or WebP is used." },
  ],
  howToSteps: ["Add one or more pictures","Choose lines or strength and the look","Press Find edges and download the result"],
  related: ["image-threshold","image-color-inverter","image-histogram"],
  privacy: "local",
  input: { accept: ".png,.jpg,.jpeg,.webp,.gif,.bmp,image/png,image/jpeg,image/webp,image/gif,image/bmp", multiple: true, minFiles: 1, maxFiles: 20, maxSizeMb: 50, batch: true },
  output: { mime: "image/png", fileName: "edges.png" },
};

export default config;
