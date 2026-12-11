import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Word to JPG",
  slug: "word-to-jpg",
  category: "Word Tools",
  description: "Draw the content of a Word document as one tall JPG picture",
  tier: "free",
  keywords: ["word", "docx", "jpg", "jpeg", "image", "picture", "convert"],
  faq: [
    { q: "Is my file uploaded?", a: "No. The file is read and converted in your browser and never leaves your device." },
    { q: "Do I get one picture per page?", a: "No. You get one tall picture of the whole document. A Word file does not store where its pages end, and this tool does not rebuild Word's page layout." },
    { q: "Will it look like the document in Word?", a: "Not exactly. Headings, paragraphs, bold and italic, lists, tables and pictures are drawn in a plain style. Fonts, colours, margins, columns, headers and footers are not reproduced. For a faithful copy, save the document as PDF in Word and convert the PDF to JPG." },
    { q: "What do the settings do?", a: "The width is the layout width in pixels; text wraps to fit it. The picture is saved at twice that width for sharpness when it fits, otherwise at that width. Quality runs from 1 to 100; lower gives a smaller file with more visible compression." },
    { q: "Is there a length limit?", a: "Yes. Browsers cannot make a picture taller than about 16,000 pixels. A longer document is refused with a message; split it with Word Splitter first." },
    { q: "Which files can I add?", a: "One .docx file up to 100 MB, judged by its content, not its name. The old .doc format and files protected with a password are refused; save them as .docx without a password first." },
  ],
  howToSteps: ["Add one .docx file", "Type the picture width and the JPG quality", "Press Convert to JPG and download the picture"],
  related: ["word-to-png", "word-splitter", "pdf-to-jpg"],
  privacy: "local",
  input: { accept: ".docx", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 100 },
  output: { mime: "image/jpeg", fileName: "document.jpg" },
};

export default config;
