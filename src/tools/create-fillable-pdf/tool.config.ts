import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Create Fillable PDF",
  slug: "create-fillable-pdf",
  category: "Advanced PDF",
  description: "Build a new PDF form from a list of questions: text boxes, tick boxes, dropdown lists and pick-one buttons",
  tier: "free",
  keywords: ["create", "fillable", "form", "fields", "form builder", "pdf"],
  faq: [
    { q: "What kinds of questions can the form have?", a: "One line of text, several lines of text, a tick box, a dropdown list and pick-one round buttons. Any question can be marked as one that must be filled in." },
    { q: "How is the form laid out?", a: "One question under the other on A4 or US Letter paper, with the label above its field. Long labels wrap, and a long form continues on further pages." },
    { q: "Can I add fields to a PDF I already have?", a: "No. This tool builds a new PDF from your questions. It does not place fields on an existing document." },
    { q: "Will the form work in every reader?", a: "The fields are standard PDF form fields with a description for screen readers. Desktop readers and current browsers fill them in; some phone viewers only display forms." },
    { q: "Which characters can I use?", a: "Latin letters, numbers and common punctuation, which is what the PDF's built-in font holds. Anything else is refused by name, with the question it is in." },
    { q: "Is anything uploaded?", a: "No. The form is built in your browser and nothing leaves your device." },
  ],
  howToSteps: ["Type a title and add your questions", "Choose each question's type, its options and whether it must be filled in", "Press Create form and download the PDF"],
  related: ["fill-pdf-forms", "flatten-pdf", "edit-pdf"],
  privacy: "local",
  input: { accept: "text/plain", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 1 },
  output: { mime: "application/pdf", fileName: "fillable-form.pdf" },
};

export default config;
