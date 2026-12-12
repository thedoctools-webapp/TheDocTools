import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Text to Speech",
  slug: "text-to-speech",
  category: "Text Tools",
  description: "Have typed or pasted text read aloud by a voice installed in your browser, with speed and pitch settings",
  tier: "free",
  keywords: ["text to speech", "read aloud", "tts", "read text out loud", "speak text", "voice reader"],
  faq: [
    { q: "Is my text sent anywhere?", a: "That depends on the voice. A voice stored on your device speaks the text without sending it anywhere. A voice marked online in the list is provided over the internet: your browser sends the text to that voice's provider (for example Google in Chrome) to be spoken. The page tells you which kind is selected. DocTools itself never receives the text." },
    { q: "Which voices can I choose?", a: "The ones your browser and device offer; the list differs between Chrome, Edge, Safari and Firefox, and between Windows, macOS, Android and iOS. DocTools adds no voices of its own. If the list is empty, your browser has not reported any voices; reading may still work with the browser's default voice." },
    { q: "Can I download the audio?", a: "No. Browsers play the speech directly and do not let a web page save it as a file, so there is nothing to download." },
    { q: "How long can the text be?", a: "Up to 20,000 characters. It is read sentence by sentence, and the page shows which part is being spoken. Browsers tend to stop part-way through one very long passage, which reading in short parts avoids." },
    { q: "What do Speed and Pitch do?", a: "Speed 1 is the voice's normal pace; 0.5 is half as fast and 2 is twice as fast. Pitch 1 is the voice's normal pitch, from 0 (lowest) to 2 (highest). Some voices ignore pitch." },
    { q: "Why does Pause not work on my phone?", a: "Some mobile browsers, Chrome on Android among them, do not support pausing speech. Use Stop there, then Read aloud to begin again." },
  ],
  howToSteps: ["Type or paste the text", "Choose a voice, speed and pitch", "Press Read aloud; use Pause or Stop as needed"],
  related: ["speech-to-text", "word-counter", "reading-time-calculator"],
  privacy: "hybrid",
  outside: "Text to Speech uses the voices of your browser. A voice stored on your device speaks without sending anything; a voice marked online sends the text to that voice's provider to be spoken. DocTools never receives the text.",
  input: { accept: "text/plain", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 1 },
  output: { mime: "text/plain;charset=utf-8", fileName: "text-to-speech.txt" },
};

export default config;
