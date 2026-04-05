import { Unlock } from "lucide-react";
import DevToolLayout from "@/components/DevToolLayout";

const decode = (text: string): string => {
  try {
    return decodeURIComponent(escape(atob(text.trim())));
  } catch {
    throw new Error("Invalid Base64 string");
  }
};

const Base64Decoder = () => (
  <DevToolLayout
    title="Base64 Decoder"
    description="Decode Base64 strings to plain text"
    icon={Unlock}
    colorClass="bg-tool-dev-encoding"
    href="/base64-decoder"
    inputLabel="Base64 Input"
    outputLabel="Decoded Text"
    inputPlaceholder="Paste Base64 string..."
    actionLabel="Decode Base64"
    process={decode}
    liveProcess
  />
);

export default Base64Decoder;
