import { Eraser } from "lucide-react";
import DevToolLayout from "@/components/DevToolLayout";

const RemovePunctuation = () => (
  <DevToolLayout
    title="Remove Punctuation"
    description="Strip all punctuation marks from your text"
    icon={Eraser}
    colorClass="bg-tool-dev-text"
    href="/remove-punctuation"
    inputLabel="Input Text"
    outputLabel="Clean Text"
    inputPlaceholder="Enter text with punctuation..."
    actionLabel="Remove Punctuation"
    process={(input) => input.replace(/[^\w\s]/g, "")}
    showSizeStats
    liveProcess
  />
);

export default RemovePunctuation;
