import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Add PDF Permissions",
  slug: "add-pdf-permissions",
  category: "PDF Security",
  description: "Block printing, copying or editing while the PDF still opens normally",
  tier: "free",
  keywords: ["permissions", "restrict", "no print", "no copy", "owner password", "pdf"],
  faq: [
    { q: "Is my PDF uploaded?", a: "No. The limits are applied in your browser and the file never leaves your device." },
    { q: "Will people need a password to open it?", a: "No. The PDF opens as usual. Readers just block the actions you turned off." },
    { q: "How strong are these limits?", a: "Adobe Reader, Chrome, Edge and most other readers respect them. Some tools can ignore them, so use Protect PDF if the content must stay private." },
    { q: "What is the settings password for?", a: "It lets you change the limits later in apps like Acrobat. Leave it empty and we create a random one that nobody, including us, ever sees." },
    { q: "Can I do several PDFs at once?", a: "Yes. Add up to 50 files and you get one ZIP." },
  ],
  howToSteps: ["Add one or more PDFs", "Turn off what readers should block", "Press Apply limits and download"],
  related: ["protect-pdf", "remove-pdf-restrictions", "add-watermark", "flatten-pdf"],
  privacy: "local",
  input: { accept: ".pdf,application/pdf", multiple: true, minFiles: 1, maxFiles: 50, maxSizeMb: 100, batch: true },
  output: { mime: "application/pdf", fileName: "limited.pdf", prefix: "limited_" },
};

export default config;
