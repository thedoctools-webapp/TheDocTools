import { KeyRound } from "lucide-react";
import DevToolLayout from "@/components/DevToolLayout";

const b64urlDecode = (s: string) => {
  s = s.replace(/-/g, "+").replace(/_/g, "/");
  while (s.length % 4) s += "=";
  return decodeURIComponent(escape(atob(s)));
};

const decode = (token: string): string => {
  const parts = token.trim().split(".");
  if (parts.length < 2) throw new Error("Invalid JWT: must have header.payload.signature");
  try {
    const header = JSON.parse(b64urlDecode(parts[0]));
    const payload = JSON.parse(b64urlDecode(parts[1]));
    const sig = parts[2] || "(none)";
    const now = Math.floor(Date.now() / 1000);
    const expInfo = payload.exp ? `\nExpires: ${new Date(payload.exp * 1000).toISOString()} ${payload.exp < now ? "❌ EXPIRED" : "✅ valid"}` : "";
    const iatInfo = payload.iat ? `\nIssued:  ${new Date(payload.iat * 1000).toISOString()}` : "";
    return `// Header\n${JSON.stringify(header, null, 2)}\n\n// Payload\n${JSON.stringify(payload, null, 2)}\n\n// Signature\n${sig}${iatInfo}${expInfo}`;
  } catch (e: any) {
    throw new Error("Invalid JWT: " + e.message);
  }
};

const JwtDecoder = () => (
  <DevToolLayout
    title="JWT Decoder"
    description="Decode JSON Web Tokens to inspect header, payload, and expiry"
    icon={KeyRound}
    colorClass="bg-tool-dev-encoding"
    href="/jwt-decoder"
    inputLabel="JWT Token"
    outputLabel="Decoded JWT"
    outputLanguage="json"
    inputPlaceholder="Paste JWT (eyJhbGciOi...)"
    actionLabel="Decode JWT"
    process={decode}
    liveProcess
  />
);

export default JwtDecoder;
