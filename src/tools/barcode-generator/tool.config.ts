import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Barcode Generator",
  slug: "barcode-generator",
  category: "Generators",
  description: "Create a Code 128, Code 39, EAN-13, EAN-8, UPC-A or ITF-14 barcode and save it as SVG or PNG. Check digits are added or checked for you.",
  tier: "free",
  keywords: ["barcode", "code 128", "code128", "code 39", "ean", "ean-13", "upc", "itf-14", "generate"],
  faq: [
    { q: "Is anything uploaded?", a: "No. Everything runs in your browser and nothing leaves this device." },
    { q: "What happens with the check digit?", a: "For EAN-13, EAN-8, UPC-A and ITF-14, leave the last digit off and it is worked out and added. If you type the full number and its last digit is wrong, the tool says which digit it should be instead of printing a barcode that will not scan." },
    { q: "Does this give me a product number I can sell with?", a: "No. The tool only draws the number you type. Retail numbers (EAN and UPC) are issued by GS1 for your company." },
    { q: "Why was my text refused?", a: "Each type holds certain characters only: Code 39 holds capital letters, digits and a few symbols, Code 128 holds standard keyboard characters, and the product types hold digits. The tool never changes your text to make it fit. A QR code can hold any text." },
    { q: "Which file should I print from?", a: "The SVG stays sharp at any size. The PNG is the exact pixel size shown, so choose a wider bar width for a larger PNG." },
  ],
  howToSteps: ["Choose the barcode type", "Type the text or number", "Create the barcode, then save it as SVG or PNG"],
  related: ["qr-code-generator", "random-number-generator", "checksum-validator"],
  privacy: "local",
  input: { accept: "text/plain", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 1 },
  output: { mime: "image/svg+xml", fileName: "barcode.svg" },
};

export default config;
