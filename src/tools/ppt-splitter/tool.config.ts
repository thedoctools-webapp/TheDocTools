import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "PPT Splitter",
  slug: "ppt-splitter",
  category: "PowerPoint Tools",
  description: "Split a PowerPoint presentation into separate presentations, one per slide or per slide range",
  tier: "free",
  keywords: ["powerpoint", "ppt", "pptx", "split", "slides", "separate", "extract slides"],
  faq: [
    { q: "Is my file uploaded?", a: "No. The file is read and converted in your browser and never leaves your device." },
    { q: "What do I get?", a: "Real .pptx files that open in PowerPoint with the original design, layouts, pictures, animations and speaker notes of their slides. With one file per slide you get a ZIP; each file is named after its slide number and title." },
    { q: "How do I make files with several slides?", a: "Choose slide ranges and type them, separated by commas. For example 1-3, 4-10 gives two files, and 5 gives a file with only slide 5. To pull out a few slides, type one range." },
    { q: "Which slide is number 1?", a: "Slides are counted in the order they are shown in the presentation, hidden slides included. The list under the settings shows that order with the slide titles and marks the hidden ones. A hidden slide stays hidden in its new file." },
    { q: "Is anything from the other slides left inside a file?", a: "No. Their slides, pictures, notes and comments are left out, and so are the old preview picture and the stored list of slide titles. The slide design (masters and layouts) and document properties such as title and author are kept in every file." },
    { q: "What changes compared with the original?", a: "A link that jumped to a slide which is not in the same file is removed; the linked text or shape stays. Sections and custom shows keep only the slides that are in the file." },
    { q: "Which files can I add?", a: "One .pptx file up to 100 MB, judged by its content, not its name. The old .ppt format and files protected with a password are refused; save them as .pptx without a password first." },
  ],
  howToSteps: ["Add one .pptx file", "Choose one file per slide, or type slide ranges", "Press Split and download the result"],
  related: ["ppt-to-images", "ppt-compressor", "ppt-to-pdf"],
  privacy: "local",
  input: { accept: ".pptx", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 100 },
  output: { mime: "application/vnd.openxmlformats-officedocument.presentationml.presentation", fileName: "slide.pptx" },
};

export default config;
