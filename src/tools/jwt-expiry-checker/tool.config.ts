import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "JWT Expiry Checker",
  slug: "jwt-expiry-checker",
  category: "Hash & Security",
  description: "Read when a JWT expires, was issued and becomes valid, on your device. The signature is not verified.",
  tier: "free",
  keywords: ["jwt", "token", "expiry", "exp", "decode"],
  faq: [
    { q: "Is my token uploaded?", a: "No. The token is read in your browser and stays on this device." },
    { q: "Does Not expired mean the token is valid?", a: "No. It only means the expiry date written inside the token is in the future. The signature is not checked, so the token could still be forged or revoked. Only the server that issued it can confirm it." },
    { q: "Which time is used?", a: "Your device clock. If it is wrong, the result will be too." },
  ],
  howToSteps: ["Paste the JWT", "Check the dates", "Copy or download the report"],
  related: ["jwt-decoder", "base64-decoder", "hmac-generator"],
  privacy: "local",
  input: { accept: "text/plain", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 1 },
  output: { mime: "text/plain;charset=utf-8", fileName: "jwt-expiry.txt" },
};

export default config;
