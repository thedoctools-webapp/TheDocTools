import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Word to PNG",
  slug: "word-to-png",
  category: "Word Tools",
  description: "Draw the content of a Word document as one tall PNG picture",
  tier: "free",
  keywords: ["word", "docx", "png", "image", "picture", "convert"],
  faq: [
    { q: "Is my file uploaded?", a: "No. The file is read and converted in your browser and never leaves your device." },
    { q: "Do I get one picture per page?", a: "No. You get one tall picture of the whole document. A Word file does not store where its pages end, and this tool does not rebuild Word's page layout." },
    { q: "Will it look like the document in Word?", a: "Not exactly. Headings, paragraphs, bold and italic, lists, tables and pictures are drawn in a plain style. Fonts, colours, margins, columns, headers and footers are not reproduced. For a faithful copy, save the document as PDF in Word and convert the PDF to PNG." },
    { q: "What does the width setting do?", a: "It is the layout width in pixels; text wraps to fit it. The picture is saved at twice that width for sharpness when it fits, otherwise at that width." },
    { q: "Is there a length limit?", a: "Yes. Browsers cannot make a picture taller than about 16,000 pixels. A longer document is refused with a message; split it with Word Splitter first." },
    { q: "Which files can I add?", a: "One .docx file up to 100 MB, judged by its content, not its name. The old .doc format and files protected with a password are refused; save them as .docx without a password first." },
  ],
  howToSteps: ["Add one .docx file", "Type the picture width", "Press Convert to PNG and download the picture"],
  related: ["word-to-jpg", "word-splitter", "pdf-to-png"],
  privacy: "local",
  input: { accept: ".docx", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 100 },
  output: { mime: "image/png", fileName: "document.png" },
};

export default config;
