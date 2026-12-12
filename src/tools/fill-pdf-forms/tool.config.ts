import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Fill PDF Forms",
  slug: "fill-pdf-forms",
  category: "Advanced PDF",
  description: "Fill in the text boxes, tick boxes, choices and lists of a PDF form, then keep it fillable or flatten it",
  tier: "free",
  keywords: ["fill", "form", "fields", "fillable", "flatten", "pdf"],
  faq: [
    { q: "Which fields can I fill in?", a: "Text boxes with one or several lines, tick boxes, pick-one buttons, dropdown lists and selection lists. Buttons, signature boxes, password boxes and fields the author locked are listed but left alone." },
    { q: "What is the difference between keeping the form fillable and flattening?", a: "Kept fillable, the answers can still be changed in any PDF reader. Flattened, the answers become part of the page and the fields are gone, which suits a final copy." },
    { q: "Why does it say my PDF has no fields?", a: "Some forms are only lines and boxes printed on the page, with nothing to type into. Use Edit PDF to write on those." },
    { q: "Why was an answer refused?", a: "The tool never cuts or changes an answer to make it fit. It stops when a text is longer than the field allows, a choice is not in the list, or a character cannot be drawn with the PDF's built-in font (Latin letters, numbers and common punctuation)." },
    { q: "Can I fill in a signed form?", a: "No. A signed or certified PDF is left alone, because any change would break its signature." },
    { q: "Are my files uploaded?", a: "No. The form is read and filled in your browser and the file never leaves your device." },
  ],
  howToSteps: ["Add a PDF form", "Fill in the fields that are listed", "Choose to keep the form fillable or flatten it, then press Fill in form and download the PDF"],
  related: ["create-fillable-pdf", "flatten-pdf", "edit-pdf", "sign-pdf"],
  privacy: "local",
  input: { accept: ".pdf,application/pdf", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 100 },
  output: { mime: "application/pdf", fileName: "filled.pdf" },
};

export default config;
