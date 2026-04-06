import { Shuffle } from "lucide-react";
import DevToolLayout from "@/components/DevToolLayout";

const RandomCase = () => (
  <DevToolLayout
    title="Random Case Generator"
    description="Randomly capitalize letters in your text"
    icon={Shuffle}
    colorClass="bg-tool-dev-text"
    href="/random-case"
    inputLabel="Input Text"
    outputLabel="Random Case Text"
    inputPlaceholder="Enter text for random casing..."
    actionLabel="Randomize Case"
    process={(input) => input.split("").map(c => Math.random() > 0.5 ? c.toUpperCase() : c.toLowerCase()).join("")}
    liveProcess={false}
  />
);

export default RandomCase;
