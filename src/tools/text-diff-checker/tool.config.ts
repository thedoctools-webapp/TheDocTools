import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Text Diff Checker",
  slug: "text-diff-checker",
  category: "Text Processing",
  description: "Compare two texts line by line or word by word and see exactly what was added and removed.",
  tier: "free",
  keywords: ["diff", "compare", "text", "difference", "patch", "unified"],
  faq: [
    { q: "Is anything uploaded?", a: "No. Everything runs in your browser and nothing leaves this device." },
    { q: "What does the line result look like?", a: "A unified diff, the format diff -u and git diff write: removed lines start with -, added lines with +, and unchanged lines around them are shown for context. You choose how many." },
    { q: "What does the word result look like?", a: "The text with removed words marked [-like this-] and added words marked {+like this+}, the marks git uses for word differences. On screen they are also struck through and underlined." },
    { q: "Do Windows and Unix line endings count as a difference?", a: "No. Lines ending in CR LF and LF are treated as the same, and the result says so when that is the only difference." },
    { q: "Is there a size limit?", a: "Each text can be up to 1 MB. Two very long texts with little in common are stopped after a few seconds with a message, instead of freezing the page." },
    { q: "Does it work for languages other than English?", a: "Yes. Words are found in every script, including languages written without spaces." },
  ],
  howToSteps: ["Paste the original text and the changed text", "Choose lines or words and what to ignore", "Compare, then read the marked result and copy or download it"],
  related: ["text-similarity-checker", "word-counter", "line-sorter"],
  privacy: "local",
  input: { accept: "text/plain", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 1 },
  output: { mime: "text/plain;charset=utf-8", fileName: "comparison.diff" },
};

export default config;
