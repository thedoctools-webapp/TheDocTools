import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "PowerPoint to PDF",
  slug: "ppt-to-pdf",
  category: "Convert to PDF",
  description: "Turn a PowerPoint presentation into a PDF with one page per slide",
  tier: "free",
  keywords: ["powerpoint", "pptx", "presentation", "slides", "convert", "pdf"],
  faq: [
    { q: "What is carried over?", a: "PowerPoint to PDF makes one PDF page per slide in the slide's own size. It places the text boxes with their text sizes, colours, bold, italic, bullets, numbering and alignment, PNG and JPG pictures, tables, rectangles, ellipses, straight lines and background colours where the slide puts them, including what the slide takes from its layout and master." },
    { q: "Will the PDF look exactly like my slides?", a: "No. PowerPoint to PDF draws each slide again from its content with its own fonts, so lines can break in other places. Charts, SmartArt, shapes other than rectangles, ellipses and lines, shadows and other effects, colour blends, turned items and animations are not drawn. The result says how many such items a file held. When an exact copy matters, export the PDF from PowerPoint or another slide program." },
    { q: "What happens to hidden slides?", a: "PowerPoint to PDF leaves them out and names their numbers in the result. Tick \"Also print hidden slides\" to include them." },
    { q: "Which files can I add?", a: "PowerPoint to PDF reads .pptx files. An old .ppt file or a password-protected file is refused; save it as .pptx without a password first." },
    { q: "Which languages can it print?", a: "Latin, Greek and Cyrillic letters with every accent, Arabic, Urdu, Persian, Hebrew, Hindi, Chinese, Japanese and Korean, common symbols and emoji in one colour. Arabic and Hebrew paragraphs are set from the right. Other writing, such as Thai, Bengali or Tamil, cannot be drawn yet: PowerPoint to PDF names such characters, and you can choose to print a ? in their place. Urdu is set in a Naskh typeface, not Nastaliq." },
    { q: "Is my presentation uploaded?", a: "No. PowerPoint to PDF works in your browser and the file never leaves your device. A font file is fetched from this site when the slides need accented or non-Latin letters; nothing is sent." },
  ],
  howToSteps: ["Add one .pptx file", "Choose whether hidden slides are printed", "Press Convert to PDF and download the file"],
  related: ["pdf-to-ppt", "ppt-to-images", "ppt-splitter", "word-to-pdf"],
  privacy: "local",
  input: { accept: ".pptx,application/vnd.openxmlformats-officedocument.presentationml.presentation", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 100 },
  output: { mime: "application/pdf", fileName: "presentation.pdf" },
};

export default config;
