import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Find and Replace",
  slug: "find-and-replace",
  category: "Advanced Text & Content",
  description: "Replace every occurrence of a word or phrase in your text, with options for matching case, whole words only, and regular expressions",
  tier: "free",
  keywords: ["find","replace","search","text","whole word","regex"],
  faq: [
    { q: "Is anything uploaded?", a: "No. Everything runs in your browser and nothing leaves this device." },
    { q: "Are special characters in my search treated as a pattern?", a: "Not unless you switch Regular expression on. Otherwise the text to find and the replacement are used exactly as typed, including dots, brackets and dollar signs." },
    { q: "What counts as a whole word?", a: "A match with no letter, digit or underscore directly before or after it, in any language. Searching for cat finds cat but not concat." },
    { q: "Does it ignore upper and lower case?", a: "Yes, unless you tick Match case." },
    { q: "What can I use in regular expression mode?", a: "JavaScript regular expressions. In the replacement, $1 stands for the first group and $& for the whole match. Whole words only is switched off in this mode; write the boundaries in the pattern yourself." },
    { q: "What if nothing matches?", a: "The tool says so and leaves the text as it is. The number of matches is shown beside the text before you press the button." },
  ],
  howToSteps: ["Paste your text","Type what to find and what to put in its place","Choose the options, check the match count and press Replace all"],
  related: ["regex-tester","remove-duplicate-lines","text-diff-checker"],
  privacy: "local",
  input: {"accept":"text/plain","multiple":false,"minFiles":1,"maxFiles":1,"maxSizeMb":1},
  output: {"mime":"text/plain;charset=utf-8","fileName":"replaced.txt"},
};

export default config;
