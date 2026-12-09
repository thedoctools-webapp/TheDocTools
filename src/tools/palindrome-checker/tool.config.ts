import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Palindrome Checker",
  slug: "palindrome-checker",
  category: "Text Utilities",
  description: "Check whether a word or sentence reads the same forwards and backwards, in any language, on your device.",
  tier: "free",
  keywords: ["palindrome", "check", "reverse", "word", "sentence", "text"],
  faq: [
    { q: "What is ignored by default?", a: "Letter case, spaces and punctuation, so \"A man, a plan, a canal: Panama\" counts as a palindrome. Each can be switched off." },
    { q: "Does it work with accents, other alphabets and emoji?", a: "Yes. Letters and digits of every language are compared, and accented letters and emoji are treated as single characters." },
    { q: "Is my text uploaded?", a: "No. The check runs in your browser." },
  ],
  howToSteps: ["Type or paste a word or sentence", "Choose what to ignore", "Run the check and read the result"],
  related: ["text-reverser", "reverse-words", "character-counter"],
  privacy: "local",
  input: { accept: "text/plain", multiple: false },
  output: { mime: "text/plain;charset=utf-8", fileName: "palindrome-check.txt" },
};

export default config;
