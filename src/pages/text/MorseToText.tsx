import { Radio } from "lucide-react";
import DevToolLayout from "@/components/DevToolLayout";

const MORSE_TO_CHAR: Record<string, string> = {
  ".-":"A","-...":"B","-.-.":"C","-..":"D",".":"E","..-.":"F","--.":"G","....":"H",
  "..":"I",".---":"J","-.-":"K",".-..":"L","--":"M","-.":"N","---":"O",".--.":"P",
  "--.-":"Q",".-.":"R","...":"S","-":"T","..-":"U","...-":"V",".--":"W","-..-":"X",
  "-.--":"Y","--..":"Z","-----":"0",".----":"1","..---":"2","...--":"3","....-":"4",
  ".....":"5","-....":"6","--...":"7","---..":"8","----.":"9","/":"  ",".-.-.-":".",
  "--..--":",","..--..":"?",
};

const MorseToText = () => (
  <DevToolLayout
    title="Morse Code to Text"
    description="Decode Morse code back to readable text"
    icon={Radio}
    colorClass="bg-tool-dev-encoding"
    href="/morse-to-text"
    inputLabel="Morse Code"
    outputLabel="Decoded Text"
    inputPlaceholder="Enter Morse code (use spaces between letters, / between words)..."
    actionLabel="Decode Morse"
    process={(input) => input.trim().split(" ").map(c => MORSE_TO_CHAR[c] || c).join("")}
    liveProcess
  />
);

export default MorseToText;
