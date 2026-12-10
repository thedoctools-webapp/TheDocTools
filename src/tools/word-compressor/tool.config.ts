import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Word Compressor",
  slug: "word-compressor",
  category: "Word Tools",
  description: "Make a Word file smaller by repacking the pictures inside it, leaving text and layout alone",
  tier: "free",
  keywords: ["word", "compress", "reduce", "size", "docx", "pictures"],
  faq: [
    { q: "Is my file uploaded?", a: "No. The file is read and repacked in your browser and never leaves your device." },
    { q: "What exactly is changed?", a: "Only the JPG and PNG pictures inside the file. JPG pictures are saved again at the quality you type; PNG pictures are repacked without losing a pixel. A picture larger than the longest side you set is scaled down. Text, layout, fonts and everything else are copied as they are." },
    { q: "Can it break my pictures?", a: "Every picture keeps its name and its type, so the document still finds each one. A picture is replaced only when the new copy is smaller. See-through areas in PNG pictures are kept." },
    { q: "Can the result be larger than the original?", a: "No. If the file cannot be made smaller with these settings, you get the original back unchanged and the result line says so." },
    { q: "Does the picture look the same in the document?", a: "Its place and size on the page do not change. A scaled-down or more strongly compressed picture is less sharp when zoomed in or printed large, so keep the original file if you may need full quality." },
    { q: "Which pictures are left alone?", a: "GIF, BMP, TIFF, EMF, WMF and SVG pictures, animated pictures, and photos stored sideways with a turn marker. The result line says how many pictures were made smaller." },
    { q: "Which files can I add?", a: "A .docx file up to 100 MB, judged by its content. The old .doc format and files protected with a password are refused; save them as .docx without a password first." },
  ],
  howToSteps: ["Add one .docx file", "Type the picture quality and the longest side in pixels", "Press Compress and download the smaller file"],
  related: ["word-to-pdf", "image-compressor", "compress-pdf"],
  privacy: "local",
  input: { accept: ".docx", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 100 },
  output: { mime: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", fileName: "compressed.docx" },
};

export default config;
