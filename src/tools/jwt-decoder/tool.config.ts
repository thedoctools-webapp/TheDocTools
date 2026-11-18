import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "JWT Decoder",
  slug: "jwt-decoder",
  category: "Advanced Developer",
  description: "Read a JSON Web Token's header, payload and expiry locally. The signature is not verified.",
  tier: "free",
  keywords: ["jwt", "json web token", "decode", "token", "auth", "expiry", "claims"],
  faq: [
    { q: "Is my token sent anywhere?", a: "No. The token is decoded in your browser and never leaves this device." },
    { q: "Does this check that the token is genuine?", a: "No. Decoding only reads the contents. Anyone can create a token with any contents, so verify the signature on your server before trusting it." },
    { q: "Can it read encrypted tokens?", a: "No. Encrypted tokens (JWE, five parts) need the decryption key and are reported instead of decoded." },
  ],
  howToSteps: ["Paste a JWT, with or without the Bearer prefix", "Decode it to see the header, payload and expiry", "Copy or download the decoded JSON"],
  related: ["base64-decoder", "json-validator", "url-decoder"],
  privacy: "local",
  input: { accept: "text/plain", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 1 },
  output: { mime: "application/json;charset=utf-8", fileName: "decoded-jwt.json" },
};

export default config;
