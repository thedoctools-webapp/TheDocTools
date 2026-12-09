import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Currency Converter",
  slug: "currency-converter",
  category: "Converters",
  description: "Convert an amount between two currencies with the exchange rate you enter, on your device.",
  tier: "free",
  keywords: ["currency", "convert", "exchange rate", "usd", "eur"],
  faq: [
    { q: "Is anything uploaded?", a: "No. Everything runs in your browser and nothing leaves this device." },
    { q: "Where does the exchange rate come from?", a: "From you. This tool works entirely on your device and does not fetch live rates, so type the rate your bank, card or exchange shows. Earlier versions used built-in example rates that were not current." },
    { q: "How is the result rounded?", a: "To the usual number of decimals for the target currency, for example 2 for euros and 0 for yen." },
  ],
  howToSteps: ["Type the amount and the two currency codes", "Type the exchange rate", "Convert, then copy or download"],
  related: ["percentage-calculator", "sales-tax-calculator", "discount-calculator"],
  privacy: "local",
  input: { accept: "text/plain", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 1 },
  output: { mime: "text/plain;charset=utf-8", fileName: "currency-conversion.txt" },
};

export default config;
