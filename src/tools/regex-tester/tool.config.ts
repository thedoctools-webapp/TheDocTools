import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Regex Tester",
  slug: "regex-tester",
  category: "Web Utilities",
  description: "Run a JavaScript regular expression over your text and see every match highlighted, with its position and groups, or the text after replacing",
  tier: "free",
  keywords: ["regex","regular expression","test","match","replace","groups"],
  faq: [
    { q: "Is anything uploaded?", a: "No. Everything runs in your browser and nothing leaves this device." },
    { q: "Which kind of regular expression is this?", a: "JavaScript's, as built into your browser. Patterns written for other languages mostly work, but a few features differ." },
    { q: "Which flags can I use?", a: "d, g, i, m, s, u, v and y, each once. Without g only the first match is found and replaced. u and v cannot be combined; the browser's own message says so." },
    { q: "How are positions counted?", a: "The index is where the match starts, counted the way JavaScript counts: from 0, with most emoji taking two places." },
    { q: "What can I write in the replacement?", a: "$1, $2 and so on for numbered groups, $<name> for named groups, $& for the whole match and $$ for a dollar sign." },
    { q: "Why did my pattern stop with a message that it took too long?", a: "Some patterns need an enormous number of steps on certain text. The pattern runs apart from the page and is stopped after a short time, so the page never freezes. Simplify the pattern or shorten the text." },
    { q: "Are there limits?", a: "The pattern can be 512 characters and the text 50,000. Every match is counted, and the first 500 are listed and highlighted." },
  ],
  howToSteps: ["Type a pattern and its flags, or pick a ready-made pattern","Paste the text to test and watch the matches appear","Choose Replace to see the changed text, then press Run to copy or download the result"],
  related: ["find-and-replace","text-diff-checker","string-escape"],
  privacy: "local",
  input: {"accept":"text/plain","multiple":false,"minFiles":1,"maxFiles":1,"maxSizeMb":1},
  output: {"mime":"text/plain;charset=utf-8","fileName":"regex-result.txt"},
};

export default config;
