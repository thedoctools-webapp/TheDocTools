import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Speech to Text",
  slug: "speech-to-text",
  category: "Text Tools",
  description: "Dictate into your microphone and get the words as text you can edit, copy or download, in the language you choose",
  tier: "free",
  keywords: ["speech to text", "dictation", "voice typing", "transcribe speech", "voice to text", "microphone to text"],
  faq: [
    { q: "Is my voice sent anywhere?", a: "Usually yes. The words are recognised by your browser's own speech feature, and most browsers do that on their maker's servers: Chrome, for example, sends the sound from your microphone to Google while you dictate. DocTools receives neither the sound nor the text. Do not dictate anything you would not want processed by your browser's maker." },
    { q: "Which browsers does it work in?", a: "Browsers that include speech recognition, such as Chrome, Edge and Safari. Firefox does not include it; the page says so instead of showing a button that does nothing." },
    { q: "Can it transcribe a recording or a video?", a: "No. It listens to the microphone only. It cannot open an audio or video file." },
    { q: "Why does it ask for the microphone?", a: "The browser needs your permission before a page may listen. Permission is asked when you press Start listening, never before, and listening ends when you press Stop or leave the page." },
    { q: "Why did it stop by itself?", a: "Browsers end a listening session after a pause in speech. With Keep listening through pauses switched on, the page starts a new session straight away until you press Stop." },
    { q: "Can I edit the text while it listens?", a: "Yes. New words are added to the end of the text as it stands, so your corrections are kept. Words still being worked out are shown below the box until they are final." },
    { q: "How accurate is it?", a: "That depends on your browser's speech service, the language, the microphone and background noise. Read the text through before you use it; punctuation is often missing." },
  ],
  howToSteps: ["Choose the language you will speak", "Press Start listening, allow the microphone and speak", "Press Stop, correct the text, then copy or download it"],
  related: ["text-to-speech", "word-counter", "case-converter"],
  privacy: "hybrid",
  outside: "Speech to Text uses your browser's speech recognition. Most browsers send the sound from your microphone to their maker's speech service to turn it into text (Chrome sends it to Google). DocTools receives neither the sound nor the text.",
  input: { accept: "text/plain", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 1 },
  output: { mime: "text/plain;charset=utf-8", fileName: "transcript.txt" },
};

export default config;
