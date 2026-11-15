import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Scan to PDF",
  slug: "scan-to-pdf",
  category: "Convert to PDF",
  description: "Capture document pages with your camera or combine uploaded JPG and PNG photos into a PDF",
  tier: "free",
  keywords: ["scan", "camera", "photo", "picture", "image", "jpg", "png", "document", "pdf"],
  faq: [
    { q: "Can I use my camera?", a: "Yes. Open the camera to capture pages, or choose photos already on your device." },
    { q: "Are pages uploaded?", a: "No. Images are combined into a PDF in your browser and remain on your device." },
    { q: "Can I search text in the PDF?", a: "This tool creates image-backed PDF pages. Use OCR PDF afterward to add searchable text." },
    { q: "Are phone photos turned upright?", a: "Yes. Sideways phone photos are oriented using their photo metadata." },
  ],
  howToSteps: ["Capture document pages or choose photos", "Arrange pages in the desired order", "Download the PDF"],
  related: ["ocr-pdf", "jpg-to-pdf", "merge-pdf", "pdf-to-jpg"],
  privacy: "local",
  input: { accept: ".jpg,.jpeg,.png,image/jpeg,image/png", multiple: true, minFiles: 1, maxFiles: 200, maxSizeMb: 50 },
  output: { mime: "application/pdf", fileName: "scanned_document.pdf" },
};

export default config;