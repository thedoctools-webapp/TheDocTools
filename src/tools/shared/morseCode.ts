import { InvalidTextInput } from "./textTransform";

// International Morse code (ITU-R M.1677-1) letters, digits and punctuation.
const MORSE: Record<string, string> = {
  A: ".-", B: "-...", C: "-.-.", D: "-..", E: ".", F: "..-.", G: "--.", H: "....", I: "..", J: ".---", K: "-.-", L: ".-..", M: "--",
  N: "-.", O: "---", P: ".--.", Q: "--.-", R: ".-.", S: "...", T: "-", U: "..-", V: "...-", W: ".--", X: "-..-", Y: "-.--", Z: "--..",
  "0": "-----", "1": ".----", "2": "..---", "3": "...--", "4": "....-", "5": ".....", "6": "-....", "7": "--...", "8": "---..", "9": "----.",
  ".": ".-.-.-", ",": "--..--", "?": "..--..", "'": ".----.", "!": "-.-.--", "/": "-..-.", "(": "-.--.", ")": "-.--.-", "&": ".-...",
  ":": "---...", ";": "-.-.-.", "=": "-...-", "+": ".-.-.", "-": "-....-", "_": "..--.-", "\"": ".-..-.", "$": "...-..-", "@": ".--.-.",
};
const FROM_MORSE = new Map(Object.entries(MORSE).map(([char, code]) => [code, char]));

/** Letters are separated by one space and words by " / "; each line of text stays on its own line. */
export function textToMorse(text: string): string {
  const missing = new Set<string>();
  const lines = text.split(/\r?\n/).map((line) => line.trim().split(/\s+/).filter(Boolean).map((word) => Array.from(word.toUpperCase(), (char) => {
    const code = MORSE[char];
    if (!code) missing.add(char);
    return code;
  }).join(" ")).join(" / "));
  if (missing.size) throw new InvalidTextInput(`Morse code has no symbol for: ${[...missing].slice(0, 10).join(" ")}. Remove or replace ${missing.size === 1 ? "it" : "them"} and try again.`);
  return lines.join("\n");
}

/** Reads dots and dashes back to capital letters. Letters are separated by spaces, words by "/" or by three or more spaces. */
export function morseToText(input: string): string {
  const normal = input.replace(/[·•∙]/g, ".").replace(/[–—−_]/g, "-");
  const stray = normal.match(/[^.\-\/\s|]/);
  if (stray) throw new InvalidTextInput(`"${stray[0]}" is not Morse code. Use dots and dashes, a space between letters and / between words.`);
  const lines = normal.split(/\r?\n/).map((line) => line.trim().split(/\s*[\/|]\s*|\s{3,}/).filter(Boolean).map((word) => word.split(/\s+/).filter(Boolean).map((code) => {
    const char = FROM_MORSE.get(code);
    if (!char) throw new InvalidTextInput(`"${code}" is not a known Morse code symbol. Check the spaces between letters.`);
    return char;
  }).join("")).join(" "));
  if (!lines.some(Boolean)) throw new InvalidTextInput("Enter Morse code to decode.");
  return lines.join("\n");
}
