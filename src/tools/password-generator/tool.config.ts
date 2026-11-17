import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Password Generator",
  slug: "password-generator",
  category: "Hash & Security",
  description: "Create random passwords, Diceware passphrases, or a list of passwords with browser cryptography.",
  tier: "free",
  keywords: ["password", "passphrase", "random", "secure", "bulk", "diceware", "generator"],
  faq: [
    { q: "Are passwords generated on a server?", a: "No. Random values and passphrases are generated locally in your browser using Web Crypto." },
    { q: "How are passphrases selected?", a: "Each word is selected uniformly from the local EFF Diceware list using unbiased random sampling." },
    { q: "What is the supported password length?", a: "Random passwords support 4 to 128 characters. Bulk mode supports 8 to 64 characters per password." },
    { q: "Are generated passwords stored?", a: "The current result and recent results are held only in the open page's memory. They are not uploaded or saved in your account." },
  ],
  howToSteps: ["Choose Random, Passphrase, or Bulk mode", "Set length, character types, words, or count", "Generate, then copy or download the result"],
  related: ["random-string-generator", "secure-token-generator", "password-strength-analyzer"],
  privacy: "local",
  input: { accept: "text/plain", multiple: false },
  output: { mime: "text/plain;charset=utf-8", fileName: "passwords.txt" },
};

export default config;