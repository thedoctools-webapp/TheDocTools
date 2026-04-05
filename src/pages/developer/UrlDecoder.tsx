import { Globe } from "lucide-react";
import DevToolLayout from "@/components/DevToolLayout";

const decode = (text: string): string => {
  try { return decodeURIComponent(text); }
  catch { throw new Error("Invalid URL encoding"); }
};

const UrlDecoder = () => (
  <DevToolLayout
    title="URL Decoder"
    description="Decode URL-encoded strings to plain text"
    icon={Globe}
    colorClass="bg-tool-dev-encoding"
    href="/url-decoder"
    inputLabel="URL Encoded Input"
    outputLabel="Decoded Text"
    inputPlaceholder="Paste URL-encoded text..."
    actionLabel="Decode URL"
    process={decode}
    liveProcess
  />
);

export default UrlDecoder;
