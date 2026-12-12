import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "PDF Markup",
  slug: "pdf-markup-tool",
  category: "Edit PDF",
  description: "Print a visible note in a coloured box on PDF pages, in the corner you choose",
  tier: "free",
  keywords: ["markup", "note", "note box", "remark", "review", "pdf"],
  faq: [
    { q: "What does the note look like?", a: "A coloured box in the corner you choose, with your text wrapped inside it. The box grows to fit the text; you set its width, the text size and the colour." },
    { q: "Can the note be removed later?", a: "No. It is printed onto the page and covers whatever is under it, so keep your original file. For a note that can be deleted later, use Annotate PDF." },
    { q: "What if the note is too long?", a: "Nothing is cut off. If the box would not fit on a page, the tool stops and tells you how much room that page has, so you can shorten the note, widen the box or use smaller text." },
    { q: "Which characters can I use?", a: "Latin letters, numbers and common punctuation, which is what the PDF's built-in font holds. Other alphabets and emoji are refused by name; Annotate PDF accepts them." },
    { q: "Does it work on turned or cropped pages?", a: "Yes. The corner is the one you see in your reader, also when the page is stored sideways or cropped." },
    { q: "Are my files uploaded?", a: "No. The note is printed in your browser and the file never leaves your device." },
  ],
  howToSteps: ["Add a PDF", "Type the note, then choose the corner, box width, text size, colour and pages", "Press Print note on PDF and download the result"],
  related: ["annotate-pdf", "highlight-pdf", "add-shapes-pdf", "edit-pdf"],
  privacy: "local",
  input: { accept: ".pdf,application/pdf", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 100 },
  output: { mime: "application/pdf", fileName: "markup.pdf" },
};

export default config;
