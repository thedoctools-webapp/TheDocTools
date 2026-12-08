import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: ".env to JSON",
  slug: "env-to-json",
  category: "Advanced Developer",
  description: "Convert the KEY=value lines of a .env file to JSON on your device.",
  tier: "free",
  keywords: ["env", "dotenv", "json", "config", "environment variables"],
  faq: [
    { q: "Is my data uploaded?", a: "No. Everything runs in your browser and your text stays on this device." },
    { q: "How are comments and quotes handled?", a: "Lines that start with # and comments after a value are left out. A # only starts a comment when a space comes before it, so a value such as pa#ss stays whole. Quoted values keep their inner spaces and # characters and may span several lines. Every value is written as text, and when a key repeats the last one is used." },
  ],
  howToSteps: ["Paste the .env text", "Convert it", "Copy or download the JSON"],
  related: ["json-validator", "yaml-to-json", "json-to-yaml"],
  privacy: "local",
  input: { accept: "text/plain", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 1 },
  output: { mime: "application/json;charset=utf-8", fileName: "env.json" },
};

export default config;
