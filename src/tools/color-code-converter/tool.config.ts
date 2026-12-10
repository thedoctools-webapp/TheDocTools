import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Color Code Converter",
  slug: "color-code-converter",
  category: "Web Utilities",
  description: "Convert colours between HEX, RGB, HSL, HSV and CMYK. Reads hex, rgb(), hsl() and CSS colour names, one per line.",
  tier: "free",
  keywords: ["color", "colour", "hex", "rgb", "hsl", "hsv", "cmyk", "convert"],
  faq: [
    { q: "Is anything uploaded?", a: "No. Everything runs in your browser and nothing leaves this device." },
    { q: "How can I write a colour?", a: "As hex with 3, 4, 6 or 8 digits, as rgb() or hsl(), or as a CSS colour name such as navy. Anything else is refused with an explanation rather than guessed." },
    { q: "Can I use the CMYK values for print?", a: "Only as a starting point. They are the plain arithmetic split of the screen colour. Real print values depend on the printer's colour profile, which a browser tool does not have." },
    { q: "Is the colour changed by converting?", a: "HEX and RGB are exact. HSL and HSV are rounded to one decimal place." },
  ],
  howToSteps: ["Type one colour per line", "Convert", "Copy or download the result"],
  related: ["wcag-color-pair", "tint-shade-generator", "color-harmony-generator"],
  privacy: "local",
  input: { accept: "text/plain", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 1 },
  output: { mime: "text/plain;charset=utf-8", fileName: "colors.txt" },
};

export default config;
