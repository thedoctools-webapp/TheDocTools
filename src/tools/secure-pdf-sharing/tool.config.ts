import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Secure PDF Sharing",
  slug: "secure-pdf-sharing",
  category: "PDF Security",
  description: "Remove hidden details and add a password before you send a PDF",
  tier: "free",
  keywords: ["secure", "share", "send", "privacy", "password", "metadata", "hidden", "clean", "pdf"],
  faq: [
    { q: "What does it remove?", a: "You choose: document details like author and software, scripts, attached files and comments. Links and form fields stay unless you fix the forms in place." },
    { q: "Is the password real?", a: "Yes. With a password the PDF is locked with AES-256 and can't be opened without it. Leave it empty to share without one." },
    { q: "Can I get the password back if I forget it?", a: "No. We never see or store it, so keep it somewhere safe." },
    { q: "Are my files uploaded?", a: "No. Everything happens in your browser and your file never leaves your device." },
  ],
  howToSteps: ["Add one or more PDFs", "Choose what to remove and add a password if you want one", "Press Prepare and download the files"],
  related: ["protect-pdf", "remove-hidden-data", "flatten-pdf", "redact-pdf"],
  privacy: "local",
  input: { accept: ".pdf,application/pdf", multiple: true, minFiles: 1, maxFiles: 50, maxSizeMb: 100, batch: true },
  output: { mime: "application/pdf", fileName: "secure.pdf", prefix: "secure_" },
};

export default config;
