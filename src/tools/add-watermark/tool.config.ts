import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Add Watermark",
  slug: "add-watermark",
  category: "Edit PDF",
  description: "Stamp text across every page of your PDFs",
  tier: "free",
  keywords: ["watermark", "stamp", "text", "confidential", "draft", "pdf"],
  faq: [
    { q: "Are my PDFs uploaded?", a: "No. The watermark is added in your browser and the file never leaves your device." },
    { q: "Can I watermark several PDFs at once?", a: "Yes. Add up to 50 files. Every file gets the same stamp and you get one ZIP." },
    { q: "Why did my watermark come out smaller?", a: "Long text is shrunk so it fits on the page instead of being cut off at the edges." },
    { q: "Which characters can I use?", a: "Basic Latin letters, numbers and punctuation. Other alphabets and emoji are not supported yet." },
  ],
  howToSteps: ["Add one or more PDFs", "Type the text and pick size, see-through level and direction", "Press Add watermark and download"],
  related: ["add-page-numbers", "flatten-pdf", "protect-pdf", "merge-pdf"],
  privacy: "local",
  input: { accept: ".pdf,application/pdf", multiple: true, minFiles: 1, maxFiles: 50, maxSizeMb: 100, batch: true },
  output: { mime: "application/pdf", fileName: "watermarked.pdf", prefix: "watermarked_" },
};

export default config;
