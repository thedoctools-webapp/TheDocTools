import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Color Harmony Generator",
  slug: "color-harmony-generator",
  category: "CSS Playground",
  description: "Create complementary, analogous, triadic, tetradic, square and monochromatic colour schemes from a base colour.",
  tier: "free",
  keywords: ["harmony", "color", "scheme", "complementary", "triadic", "palette"],
  faq: [
    { q: "Is anything uploaded?", a: "No. Everything runs in your browser and nothing leaves this device." },
    { q: "How can I write a colour?", a: "As hex with 3, 4, 6 or 8 digits, as rgb() or hsl(), or as a CSS colour name such as navy. Anything else is refused with an explanation rather than guessed." },
    { q: "How are the colours made?", a: "By turning the hue of your colour on the colour wheel while keeping its saturation and lightness. Monochromatic keeps the hue and changes the lightness." },
    { q: "Why do I get the same colour several times?", a: "A grey has no hue, so turning it changes nothing. Pick a colour with some saturation." },
  ],
  howToSteps: ["Enter a base colour", "Choose a scheme", "Create the scheme, then copy or download it"],
  related: ["tint-shade-generator", "wcag-color-pair", "color-code-converter"],
  privacy: "local",
  input: { accept: "text/plain", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 1 },
  output: { mime: "text/plain;charset=utf-8", fileName: "color-scheme.txt" },
};

export default config;
