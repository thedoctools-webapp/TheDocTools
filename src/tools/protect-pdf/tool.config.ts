import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Protect PDF",
  slug: "protect-pdf",
  category: "PDF Security",
  description: "Lock your PDFs with a password using AES-256 encryption",
  tier: "free",
  keywords: ["protect", "encrypt", "password", "secure", "lock", "aes", "pdf"],
  faq: [
    { q: "Are my PDFs or my password uploaded?", a: "No. Locking happens in your browser. The file and the password never leave your device." },
    { q: "How strong is the lock?", a: "Files are encrypted with AES-256, the strongest standard for PDFs. Anyone opening the file needs the password." },
    { q: "Can you recover a forgotten password?", a: "No. We never see or store it. Keep the password somewhere safe before you share the file." },
    { q: "What do the print and copy settings do?", a: "They ask PDF readers to block printing, copying or editing. Most readers respect them, but they are not a hard guarantee." },
    { q: "Can I protect several PDFs at once?", a: "Yes. Add up to 50 files. They all get the same password and you download one ZIP." },
  ],
  howToSteps: ["Add one or more PDFs", "Type a password twice and choose what readers may do", "Press Protect and download the locked PDF"],
  related: ["unlock-pdf", "add-watermark", "flatten-pdf", "pdf-metadata-editor"],
  privacy: "local",
  input: { accept: ".pdf,application/pdf", multiple: true, minFiles: 1, maxFiles: 50, maxSizeMb: 100, batch: true },
  output: { mime: "application/pdf", fileName: "protected.pdf", prefix: "protected_" },
};

export default config;
