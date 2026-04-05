import { Globe } from "lucide-react";
import DevToolLayout from "@/components/DevToolLayout";

const UrlEncoder = () => (
  <DevToolLayout
    title="URL Encoder"
    description="Encode text for safe use in URLs"
    icon={Globe}
    colorClass="bg-tool-dev-encoding"
    href="/url-encoder"
    inputLabel="Plain Text"
    outputLabel="URL Encoded"
    inputPlaceholder="Enter text to URL encode..."
    actionLabel="Encode URL"
    process={(t) => encodeURIComponent(t)}
    showSizeStats
    liveProcess
  />
);

export default UrlEncoder;
