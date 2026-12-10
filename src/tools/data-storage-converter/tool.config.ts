import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Data Storage Converter",
  slug: "data-storage-converter",
  category: "Converters",
  description: "Convert between bits, bytes, KB, MB, GB, TB (thousands) and KiB, MiB, GiB, TiB (steps of 1,024).",
  tier: "free",
  keywords: ["data","storage","bytes","mb","gb","gib"],
  faq: [
    { q: "Is anything uploaded?", a: "No. The conversion runs in your browser and nothing leaves this device." },
    { q: "How exact are the results?", a: "Units use their exact legal definitions, for example 1 inch = 25.4 mm and 1 pound = 453.59237 g. Results show up to 12 significant digits." },
    { q: "Is 1 GB 1,000 MB or 1,024 MB?", a: "1 GB is 1,000 MB. The unit that is 1,024 MiB is called 1 GiB, and both are offered." },
  ],
  howToSteps: ["Type the value", "Choose the units to convert from and to", "Convert, then copy or download the result"],
  related: ["unit-converter","length-converter","weight-converter"],
  privacy: "local",
  input: { accept: "text/plain", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 1 },
  output: { mime: "text/plain;charset=utf-8", fileName: "data-storage-conversion.txt" },
};

export default config;
