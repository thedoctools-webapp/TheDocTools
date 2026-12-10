import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Color Palette Generator",
  slug: "color-palette-generator",
  category: "Misc Utilities",
  description: "Create a colour palette from a base colour: complementary, analogous, triadic, tetradic, square or monochromatic. Your colour is always part of the palette.",
  tier: "free",
  keywords: ["color", "palette", "generate", "design", "scheme"],
  faq: [
    { q: "Is anything uploaded?", a: "No. Everything runs in your browser and nothing leaves this device." },
    { q: "How can I write the colour?", a: "As hex with 3, 4, 6 or 8 digits, as rgb() or hsl(), or as a CSS colour name such as navy. Anything else is refused with an explanation rather than guessed." },
    { q: "How are the colours made?", a: "By turning the hue of your colour on the colour wheel while keeping its saturation and lightness. Monochromatic keeps the hue and changes the lightness." },
    { q: "Why do I get the same colour several times?", a: "A grey has no hue, so turning it changes nothing. Pick a colour with some saturation." },
  ],
  howToSteps: ["Enter a base colour", "Choose a scheme", "Create the palette, then copy or download it"],
  related: ["color-harmony-generator", "tint-shade-generator", "wcag-color-pair"],
  privacy: "local",
  input: { accept: "text/plain", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 1 },
  output: { mime: "text/plain;charset=utf-8", fileName: "color-palette.txt" },
};

export default config;
