import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Reading Time Calculator",
  slug: "reading-time-calculator",
  category: "Text Utilities",
  description: "Estimate how long a text takes to read silently and to speak aloud, on your device.",
  tier: "free",
  keywords: ["reading", "time", "speaking", "words", "minutes"],
  faq: [
    { q: "Is my text uploaded?", a: "No. Everything runs in your browser and your text stays on this device." },
    { q: "How is the time worked out?", a: "Words divided by the reading speed you set. Speaking time uses 130 words per minute. Both are estimates." },
    { q: "What speed should I use?", a: "About 225 words per minute for an average adult, 150 for careful reading, 350 for skimming." },
  ],
  howToSteps: ["Paste or type text", "Set the reading speed", "Read the live estimate or create a report"],
  related: ["word-counter", "text-statistics", "sentence-counter"],
  privacy: "local",
  input: { accept: "text/plain", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 1 },
  output: { mime: "text/plain;charset=utf-8", fileName: "reading-time.txt" },
};

export default config;
