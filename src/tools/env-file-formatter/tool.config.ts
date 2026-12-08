import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: ".env Formatter",
  slug: "env-file-formatter",
  category: "Advanced Developer",
  description: "Tidy the spacing of a .env file and check every line, on your device.",
  tier: "free",
  keywords: ["env", "dotenv", "config", "format", "validate"],
  faq: [
    { q: "Is my data uploaded?", a: "No. Everything runs in your browser and your text stays on this device." },
    { q: "Does it change my values?", a: "No. Values are written back exactly as typed, quotes included, and comments stay where they were. Only spacing around the equals sign, indentation and repeated blank lines are tidied. Key names change only if you choose upper case. A line that is not a KEY=value pair is reported with its line number." },
  ],
  howToSteps: ["Paste the .env text", "Choose whether to upper-case keys", "Format and copy or download the result"],
  related: ["env-to-json", "json-validator", "yaml-validator"],
  privacy: "local",
  input: { accept: "text/plain", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 1 },
  output: { mime: "text/plain;charset=utf-8", fileName: "formatted.env" },
};

export default config;
