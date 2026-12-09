import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Random String Generator",
  slug: "random-string-generator",
  category: "Hash & Security",
  description: "Generate random strings from letters, digits, hex or your own characters with browser cryptography, up to 100 at a time.",
  tier: "free",
  keywords: ["random", "string", "token", "generate", "alphanumeric", "hex", "secure"],
  faq: [
    { q: "How random are the strings?", a: "Each character is chosen with your browser's secure random source, and every character in the set is equally likely." },
    { q: "Can I use my own characters?", a: "Yes. Choose Custom and type the characters to pick from. A character typed twice still counts once." },
    { q: "Are the strings stored?", a: "No. They are made in your browser and are not uploaded or saved." },
  ],
  howToSteps: ["Set the length and how many strings you need", "Choose a character set or enter your own", "Generate, then copy or download the list"],
  related: ["password-generator", "uuid-generator", "secure-token-generator"],
  privacy: "local",
  input: { accept: "text/plain", multiple: false },
  output: { mime: "text/plain;charset=utf-8", fileName: "random-strings.txt" },
};

export default config;
