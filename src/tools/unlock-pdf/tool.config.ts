import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Unlock PDF",
  slug: "unlock-pdf",
  category: "PDF Security",
  description: "Remove the password from a PDF you can open",
  tier: "free",
  keywords: ["unlock", "password", "remove", "decrypt", "pdf"],
  faq: [
    { q: "Are my PDFs or my password uploaded?", a: "No. Unlocking happens in your browser. Nothing leaves your device." },
    { q: "Do I need the password?", a: "Yes, if the PDF asks for one when you open it. This tool removes a password you know. It does not guess or crack passwords." },
    { q: "What about PDFs that open but block printing or copying?", a: "Leave the password empty. Those limits are removed and you get a normal PDF back." },
    { q: "Which locks are supported?", a: "Password locks made with AES-256, AES-128 or the older RC4. Files locked to a certificate instead of a password can't be opened here." },
    { q: "Can I unlock several PDFs at once?", a: "Yes, if they share the same password. Add up to 50 files and you get one ZIP." },
  ],
  howToSteps: ["Add one or more locked PDFs", "Type the password, or leave it empty if the file opens without one", "Press Unlock and download the PDF"],
  related: ["protect-pdf", "merge-pdf", "compress-pdf", "pdf-metadata-editor"],
  privacy: "local",
  input: { accept: ".pdf,application/pdf", multiple: true, minFiles: 1, maxFiles: 50, maxSizeMb: 100, batch: true },
  output: { mime: "application/pdf", fileName: "unlocked.pdf", prefix: "unlocked_" },
};

export default config;
