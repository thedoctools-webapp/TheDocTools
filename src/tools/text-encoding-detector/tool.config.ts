import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Text Encoding Detector",
  slug: "text-encoding-detector",
  category: "Text Conversion",
  description: "See which characters a text contains, its size in UTF-8 and UTF-16, and the smallest common encoding that can hold it.",
  tier: "free",
  keywords: ["encoding", "utf-8", "ascii", "latin-1", "bom"],
  faq: [
    { q: "Is my text uploaded?", a: "No. Everything runs in your browser and your text stays on this device." },
    { q: "Can it tell which encoding a file was saved in?", a: "No. Pasted text has already been decoded by your browser, so the original file encoding is gone. The report shows which encodings can hold the text and warns about signs of an earlier wrong decoding." },
    { q: "What are the warning signs?", a: "Replacement characters and pairs such as an accented A followed by a symbol often mean UTF-8 text was once opened as Latin-1 or Windows-1252." },
  ],
  howToSteps: ["Paste the text", "Analyze", "Read, copy or download the report"],
  related: ["unicode-inspector", "character-counter", "unicode-escape"],
  privacy: "local",
  input: { accept: "text/plain", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 1 },
  output: { mime: "text/plain;charset=utf-8", fileName: "encoding-report.txt" },
};

export default config;
