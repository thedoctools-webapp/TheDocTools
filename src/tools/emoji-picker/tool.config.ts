import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Emoji Picker",
  slug: "emoji-picker",
  category: "Misc Utilities",
  description: "Search the full Unicode emoji list by name or keyword, filter by group, choose a skin tone and copy an emoji with one tap.",
  tier: "free",
  keywords: ["emoji", "emojis", "copy", "paste", "smiley", "symbols", "search"],
  faq: [
    { q: "Is anything uploaded?", a: "No. Everything runs in your browser and nothing leaves this device." },
    { q: "Why does an emoji show as an empty box or as two pictures?", a: "Emoji are drawn by your own device. An older phone or computer may not have newer emoji yet, so it shows a box or the separate parts. The copied emoji is still correct and shows properly on devices that have it; hold the pointer over an emoji to see which emoji version added it." },
    { q: "How does search work?", a: "Every word you type must appear in the emoji's Unicode name or its search words, in English. Names that start with your search come first. You can also paste an emoji to find its name." },
    { q: "Which emoji change with the skin tone?", a: "Only the ones Unicode defines tones for, such as hands and people. All others stay as they are." },
    { q: "Is my recent list saved?", a: "No. It is kept only while this page is open." },
  ],
  howToSteps: ["Search by name or keyword, or pick a group", "Choose a skin tone if you want one", "Tap an emoji to copy it"],
  related: ["unicode-inspector", "character-counter", "text-to-slug"],
  privacy: "local",
  input: { accept: "text/plain", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 1 },
  output: { mime: "text/plain;charset=utf-8", fileName: "emoji.txt" },
};

export default config;
