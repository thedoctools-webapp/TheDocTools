import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "QR Code Generator",
  slug: "qr-code-generator",
  category: "Generators",
  description: "Turn text or a web address into a QR code and save it as a sharp SVG or PNG. Choose the error correction, size, border and colours.",
  tier: "free",
  keywords: ["qr", "qr code", "generate", "url", "link", "svg", "png"],
  faq: [
    { q: "Is anything uploaded?", a: "No. Everything runs in your browser and nothing leaves this device." },
    { q: "Does the code expire or track scans?", a: "No. The text is stored in the picture itself, so the code keeps working for as long as the text or address it holds is valid. Nothing passes through this site when it is scanned, so scans are not counted." },
    { q: "Is my text changed in any way?", a: "No. It is stored exactly as typed, including spaces and line breaks at the start or end. The page tells you when your text has them." },
    { q: "Which error correction should I choose?", a: "Medium suits most uses. Higher levels let the code survive more dirt or damage but need more squares, so the code gets denser. Lower levels hold more text." },
    { q: "How much text fits?", a: "Up to 2,953 bytes at Low error correction, less at higher levels. Text that does not fit is refused with its size instead of being cut." },
    { q: "Which colours scan well?", a: "Dark squares on a light background. Many scanner apps cannot read light squares on dark or colours of similar brightness; the page warns you about both." },
  ],
  howToSteps: ["Type or paste the text or web address", "Choose the error correction, size, border and colours", "Create the code, test it with your phone, then save it as SVG or PNG"],
  related: ["barcode-generator", "url-encoder", "random-string-generator"],
  privacy: "local",
  input: { accept: "text/plain", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 1 },
  output: { mime: "image/svg+xml", fileName: "qr-code.svg" },
};

export default config;
