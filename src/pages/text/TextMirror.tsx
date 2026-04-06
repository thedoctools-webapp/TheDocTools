import { FlipHorizontal } from "lucide-react";
import DevToolLayout from "@/components/DevToolLayout";

const TextMirror = () => (
  <DevToolLayout
    title="Text Mirror Generator"
    description="Reverse and mirror your text horizontally"
    icon={FlipHorizontal}
    colorClass="bg-tool-dev-text"
    href="/text-mirror"
    inputLabel="Original Text"
    outputLabel="Mirrored Text"
    inputPlaceholder="Enter text to mirror..."
    actionLabel="Mirror Text"
    process={(input) => input.split("\n").map(line => line.split("").reverse().join("")).join("\n")}
    liveProcess
  />
);

export default TextMirror;
