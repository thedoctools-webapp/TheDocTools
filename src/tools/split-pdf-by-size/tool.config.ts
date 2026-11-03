import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Split PDF by Size",
  slug: "split-pdf-by-size",
  category: "Organize PDF",
  description: "Split a PDF into parts that each stay under a file size, such as an email limit",
  tier: "free",
  keywords: ["split", "size", "mb", "email limit", "attachment", "parts", "pdf"],
  faq: [
    { q: "How does it decide where to split?", a: "It fills each part with as many whole pages as fit under your size limit, then starts the next part. Pages are never cut in half." },
    { q: "What if one page is bigger than my limit?", a: "That page gets a part of its own and the result tells you which page it was. Try Compress PDF on it to make it smaller." },
    { q: "What size should I pick for email?", a: "Most email services accept attachments up to 20 or 25 MB. Picking 10 MB leaves room for other attachments." },
    { q: "Are my files uploaded?", a: "No. Splitting happens in your browser and your files never leave your device." },
  ],
  howToSteps: ["Add your PDF", "Pick the largest size each part may be", "Download the parts as one ZIP"],
  related: ["split-pdf", "compress-pdf", "merge-pdf", "extract-pages"],
  privacy: "local",
  input: { accept: ".pdf,application/pdf", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 500 },
  output: { mime: "application/zip", fileName: "parts.zip" },
};

export default config;
