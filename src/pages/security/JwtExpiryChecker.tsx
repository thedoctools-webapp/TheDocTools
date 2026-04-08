import { Clock } from "lucide-react";
import DevToolLayout from "@/components/DevToolLayout";
const JwtExpiryChecker = () => (<DevToolLayout title="JWT Expiry Checker" description="Decode JWT and check expiration" icon={Clock} colorClass="bg-tool-dev-web" href="/jwt-expiry-checker" inputLabel="JWT Token" outputLabel="Decoded JWT" inputPlaceholder="eyJhbGciOiJIUzI1NiJ9..." actionLabel="Decode"
  process={(input) => {
    try {
      const parts = input.split(".");
      if (parts.length !== 3) return "Invalid JWT format (expected 3 parts)";
      const header = JSON.parse(atob(parts[0].replace(/-/g, "+").replace(/_/g, "/")));
      const payload = JSON.parse(atob(parts[1].replace(/-/g, "+").replace(/_/g, "/")));
      const exp = payload.exp ? new Date(payload.exp * 1000) : null;
      const iat = payload.iat ? new Date(payload.iat * 1000) : null;
      const isExpired = exp ? exp < new Date() : false;
      return `Header:\n${JSON.stringify(header, null, 2)}\n\nPayload:\n${JSON.stringify(payload, null, 2)}\n\n${"─".repeat(30)}\nIssued: ${iat?.toISOString() || "N/A"}\nExpires: ${exp?.toISOString() || "N/A"}\nStatus: ${exp ? (isExpired ? "❌ EXPIRED" : "✅ VALID") : "⚠️ No expiry"}`;
    } catch { return "Failed to decode JWT"; }
  }} liveProcess />);
export default JwtExpiryChecker;
