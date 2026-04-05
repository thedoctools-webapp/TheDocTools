import { Lock } from "lucide-react";
import DevToolLayout from "@/components/DevToolLayout";

const encode = (text: string): string => btoa(unescape(encodeURIComponent(text)));

const Base64Encoder = () => (
  <DevToolLayout
    title="Base64 Encoder"
    description="Encode text to Base64 format"
    icon={Lock}
    colorClass="bg-tool-dev-encoding"
    href="/base64-encoder"
    inputLabel="Plain Text"
    outputLabel="Base64 Encoded"
    inputPlaceholder="Enter text to encode..."
    actionLabel="Encode to Base64"
    process={encode}
    showSizeStats
    liveProcess
  />
);

export default Base64Encoder;
