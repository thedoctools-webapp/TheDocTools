import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Repair PDF",
  slug: "repair-pdf",
  category: "Optimize PDF",
  description: "Fix PDFs that will not open or show missing pages",
  tier: "free",
  keywords: ["repair", "fix", "broken", "corrupted", "damaged", "recover", "pdf"],
  faq: [
    { q: "Are my PDFs uploaded?", a: "No. Repair happens in your browser and the file never leaves your device." },
    { q: "What can be fixed?", a: "Files cut short by a failed download, files with a broken index, and files whose page list was lost. Readable pages are saved into a clean new file." },
    { q: "Are forms and bookmarks kept?", a: "Yes. Everything that can still be read is kept, including form fields, links and bookmarks." },
    { q: "Can it fix a password-protected PDF?", a: "Unlock it with Unlock PDF first, then repair it." },
  ],
  howToSteps: ["Add one or more damaged PDFs", "Press Repair", "Download the fixed PDF"],
  related: ["compress-pdf", "unlock-pdf", "merge-pdf", "pdf-metadata-editor"],
  privacy: "local",
  input: { accept: ".pdf,application/pdf", multiple: true, minFiles: 1, maxFiles: 20, maxSizeMb: 100, batch: true },
  output: { mime: "application/pdf", fileName: "repaired.pdf", prefix: "repaired_" },
};

export default config;
