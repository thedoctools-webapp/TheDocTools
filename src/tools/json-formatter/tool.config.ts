import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "JSON Formatter",
  slug: "json-formatter",
  category: "JSON Tools",
  description: "Lay JSON out with 2 spaces, 4 spaces or tabs, see where a mistake is by line and column, and browse the result as a tree with a copyable path for every value",
  tier: "free",
  keywords: ["json","format","beautify","pretty print","tree","jsonpath"],
  faq: [
    { q: "Is anything uploaded?", a: "No. Everything runs in your browser and nothing leaves this device." },
    { q: "Are my numbers changed?", a: "No. Every number and text value is copied exactly as written, so a 20-digit ID keeps all its digits and 1.50 stays 1.50. Only the spacing between values changes." },
    { q: "What happens when the JSON has a mistake?", a: "Nothing is formatted. The message names the line and column of the first mistake and says what was expected there, for example a comma before a closing brace or text in single quotes." },
    { q: "What is the path shown in the tree?", a: "It is the JSONPath of that value, such as $.items[0].name. Keys that are not plain names are written in brackets and quotes, for example $['first name']. The copy button beside each row copies it." },
    { q: "Are repeated keys kept?", a: "Yes in the formatted text, which keeps every entry as written. The tree shows one entry per key, the last one, the same way programs read it." },
    { q: "How do I make it small again?", a: "Use the JSON Minifier, which removes the spacing the same exact way." },
  ],
  howToSteps: ["Paste your JSON","Choose 2 spaces, 4 spaces or tabs","Press Format JSON, then read the formatted text or open the tree"],
  related: ["json-validator","json-minifier","json-to-table"],
  privacy: "local",
  input: {"accept":"text/plain","multiple":false,"minFiles":1,"maxFiles":1,"maxSizeMb":5},
  output: {"mime":"application/json;charset=utf-8","fileName":"formatted.json"},
};

export default config;
