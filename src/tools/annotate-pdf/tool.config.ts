import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Annotate PDF",
  slug: "annotate-pdf",
  category: "Advanced PDF",
  description: "Add a comment to PDF pages as a note icon that readers can open, list and delete",
  tier: "free",
  keywords: ["annotate", "comment", "sticky note", "note", "review", "pdf"],
  faq: [
    { q: "What exactly is added?", a: "A real PDF comment. A small note icon appears in the corner you choose, and the reader shows your text when the icon is opened and in its comment list." },
    { q: "Does it change the page?", a: "No. The page content stays as it is. The comment sits on top and can be deleted later in any PDF reader that edits comments." },
    { q: "Can I write in any language?", a: "Yes. The comment is stored as text, so every alphabet and emoji are kept. How they look depends on the reader that shows them." },
    { q: "Will the comment show when printed?", a: "Usually only the icon prints, and many readers print no comments unless asked. For text that is always visible on the page and on paper, use PDF Markup." },
    { q: "Why was my file refused?", a: "A signed or certified PDF is left alone, because any change would break its signature. A locked PDF needs Unlock PDF first." },
    { q: "Are my files uploaded?", a: "No. The comment is added in your browser and the file never leaves your device." },
  ],
  howToSteps: ["Add a PDF", "Type the comment, then choose the corner, icon colour and pages", "Press Add comment and download the PDF"],
  related: ["pdf-markup-tool", "highlight-pdf", "underline-pdf-text", "edit-pdf"],
  privacy: "local",
  input: { accept: ".pdf,application/pdf", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 100 },
  output: { mime: "application/pdf", fileName: "annotated.pdf" },
};

export default config;
