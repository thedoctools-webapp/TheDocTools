import { Radio } from "lucide-react";
import DevToolLayout from "@/components/DevToolLayout";

const MORSE: Record<string, string> = {
  A:".-",B:"-...",C:"-.-.",D:"-..",E:".",F:"..-.",G:"--.",H:"....",I:"..",J:".---",
  K:"-.-",L:".-..",M:"--",N:"-.",O:"---",P:".--.",Q:"--.-",R:".-.",S:"...",T:"-",
  U:"..-",V:"...-",W:".--",X:"-..-",Y:"-.--",Z:"--..",
  "0":"-----","1":".----","2":"..---","3":"...--","4":"....-",
  "5":".....","6":"-....","7":"--...","8":"---..","9":"----.",
  " ":"/",".":".-.-.-",",":"--..--","?":"..--..",
};

const TextToMorse = () => (
  <DevToolLayout
    title="Text to Morse Code"
    description="Convert text into Morse code dots and dashes"
    icon={Radio}
    colorClass="bg-tool-dev-encoding"
    href="/text-to-morse"
    inputLabel="Text"
    outputLabel="Morse Code"
    inputPlaceholder="Enter text to convert..."
    actionLabel="Convert to Morse"
    process={(input) => input.toUpperCase().split("").map(c => MORSE[c] || c).join(" ")}
    liveProcess
  />
);

export default TextToMorse;
