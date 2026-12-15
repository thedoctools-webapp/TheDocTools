import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Draw on PDF",
  slug: "draw-on-pdf",
  category: "Edit PDF",
  description: "Draw freehand pen lines on any page of a PDF",
  tier: "free",
  keywords: ["draw", "freehand", "pen", "scribble", "mark up", "handwriting", "pdf"],
  faq: [
    { q: "Can I draw on any page?", a: "Yes. Move between pages with the page buttons or type a page number. Each page keeps its own lines, and each line keeps the colour and thickness it was drawn with." },
    { q: "Can I use it without a mouse or finger?", a: "Yes. Move to the drawing area with Tab, steer the pen with the arrow keys and press Space to put the pen down or lift it." },
    { q: "How do I scroll the page on a phone?", a: "Switch the pen off with the Pen button. Your finger then scrolls as usual. Switch it back on to draw." },
    { q: "Can the lines be removed later?", a: "Not with this tool. The lines become part of the page, like ink. Keep your original file if you may need a clean copy." },
    { q: "Does it work on turned or trimmed pages?", a: "Yes. Lines land where you drew them, as the page is shown." },
    { q: "Are my files uploaded?", a: "No. The lines are added in your browser and your file never leaves your device." },
  ],
  howToSteps: ["Add a PDF", "Pick a pen colour and thickness and draw on the pages", "Press Save drawing and download the PDF"],
  related: ["add-shapes-pdf", "add-arrows-pdf", "pdf-markup-tool", "sign-pdf"],
  privacy: "local",
  input: { accept: ".pdf,application/pdf", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 100 },
  output: { mime: "application/pdf", fileName: "drawn.pdf" },
};

export default config;
