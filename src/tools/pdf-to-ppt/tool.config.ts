import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "PDF to PowerPoint",
  slug: "pdf-to-ppt",
  category: "Convert from PDF",
  description: "Turn each PDF page into a PowerPoint slide",
  tier: "free",
  keywords: ["pdf", "powerpoint", "pptx", "ppt", "slides", "presentation", "convert"],
  faq: [
    { q: "Can I edit the text on the slides?", a: "No. PDF to PowerPoint places a picture of each page on its own slide, so the slides look like the pages but their text is part of the picture. You can add your own text boxes, shapes and slides around them." },
    { q: "Is the result a real PowerPoint file?", a: "Yes. PDF to PowerPoint saves a .pptx file that PowerPoint, Google Slides, Keynote and LibreOffice open directly." },
    { q: "What size are the slides?", a: "The slides take the shape of the first page you convert. A page of another shape is fitted whole inside the slide and centred, never stretched." },
    { q: "Which sharpness should I pick?", a: "Sharp (150 dpi) suits most screens and projectors. Print (300 dpi) stays crisp when zoomed in but makes a much larger file. JPG makes smaller files; PNG keeps text and lines crisper." },
    { q: "How many pages can I convert?", a: "Up to 500 pages at a time. For a longer PDF, choose Some pages and convert it in parts." },
    { q: "Are my PDFs uploaded?", a: "No. PDF to PowerPoint draws the pages in your browser and the file never leaves your device." },
  ],
  howToSteps: ["Add one PDF", "Choose the pages, the sharpness and the picture type", "Press Convert to PowerPoint and download the .pptx file"],
  related: ["ppt-to-pdf", "pdf-to-jpg", "pdf-to-word", "ppt-to-images"],
  privacy: "local",
  input: { accept: ".pdf,application/pdf", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 200 },
  output: { mime: "application/vnd.openxmlformats-officedocument.presentationml.presentation", fileName: "slides.pptx" },
};

export default config;
