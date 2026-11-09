import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Add Image to PDF",
  slug: "add-image-to-pdf",
  category: "Edit PDF",
  description: "Put a picture, logo or stamp on PDF pages",
  tier: "free",
  keywords: ["image", "picture", "logo", "stamp", "photo", "insert", "add", "jpg", "png", "pdf"],
  faq: [
    { q: "Which pictures can I use?", a: "JPG and PNG. PNG pictures keep their see-through parts, which works well for logos and signatures." },
    { q: "Can I put it on every page?", a: "Yes. Choose All pages, or Some pages and type page numbers like 1-3, 5." },
    { q: "Will it be sideways on turned pages?", a: "No. The spot you pick is where it appears as the page is shown, and the picture stays upright." },
    { q: "Are my files uploaded?", a: "No. The picture is added in your browser and your files never leave your device." },
  ],
  howToSteps: ["Add one PDF and one JPG or PNG", "Pick the spot, size and pages", "Press Add picture and download the PDF"],
  related: ["add-watermark", "sign-pdf", "jpg-to-pdf", "add-header-footer"],
  privacy: "local",
  input: { accept: ".pdf,application/pdf,.jpg,.jpeg,.png,image/jpeg,image/png", multiple: true, minFiles: 2, maxFiles: 2, maxSizeMb: 100 },
  output: { mime: "application/pdf", fileName: "image-added.pdf" },
};

export default config;
