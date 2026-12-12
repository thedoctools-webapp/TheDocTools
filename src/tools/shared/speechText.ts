// Pure helpers for the two speech tools. The browser's speech features are passed in
// or used only in the tool screens, so everything here runs in Node tests.

/** A setting the user has to change before speaking or listening can start. */
export class InvalidSpeechInput extends Error {
  constructor(message: string) { super(message); this.name = "InvalidSpeechInput"; }
}

export const MAX_SPEECH_CHARACTERS = 20_000;
export const MAX_PART_CHARACTERS = 200;

type SegmenterCtor = new (locale?: string, options?: { granularity: string }) => { segment(text: string): Iterable<{ segment: string }> };
const sentences = (text: string): string[] => {
  const Segmenter = (Intl as { Segmenter?: SegmenterCtor }).Segmenter;
  if (Segmenter) return Array.from(new Segmenter(undefined, { granularity: "sentence" }).segment(text), (s) => s.segment);
  return text.match(/[^.!?。！？\n]+[.!?。！？]*\s*|\n+/g) ?? [text];
};

/**
 * Cuts text into short parts to be spoken one after another: whole sentences where they fit,
 * otherwise at a space, and only inside a word when a single word is longer than a part.
 * Browsers stop speaking a long text part-way, so each part stays short. No character is dropped except surrounding spaces.
 */
export function splitForSpeech(text: string, max = MAX_PART_CHARACTERS): string[] {
  const parts: string[] = [];
  for (const raw of sentences(text)) {
    let rest = raw.trim();
    while ([...rest].length > max) {
      const head = [...rest].slice(0, max).join("");
      const space = head.search(/\s\S*$/);
      const cut = space > 0 ? space : head.length;
      parts.push(rest.slice(0, cut).trim());
      rest = rest.slice(cut).trim();
    }
    if (rest) parts.push(rest);
  }
  return parts;
}

export interface SpeechSettings { text: string; rate: number; pitch: number }
export const DEFAULT_SPEECH: SpeechSettings = { text: "", rate: 1, pitch: 1 };
/** Checks what was typed and returns the parts to speak. Speed and pitch outside their range are refused, not pulled back in. */
export function speechPlan(settings: SpeechSettings): { parts: string[]; rate: number; pitch: number } {
  if (settings.text.trim() === "") throw new InvalidSpeechInput("Type or paste the text to read aloud first.");
  if ([...settings.text].length > MAX_SPEECH_CHARACTERS) throw new InvalidSpeechInput(`The text can be at most ${MAX_SPEECH_CHARACTERS.toLocaleString("en-US")} characters; this one has ${[...settings.text].length.toLocaleString("en-US")}.`);
  for (const [label, value, min, low] of [["Speed", settings.rate, 0.5, 2], ["Pitch", settings.pitch, 0, 2]] as const) {
    if (typeof value !== "number" || !Number.isFinite(value) || value < min || value > low) throw new InvalidSpeechInput(`${label}: use a number from ${min} to ${low}.`);
  }
  return { parts: splitForSpeech(settings.text), rate: settings.rate, pitch: settings.pitch };
}

export interface VoiceFacts { name: string; lang: string; localService: boolean; default?: boolean; voiceURI?: string }
export interface VoiceChoice { id: string; label: string; online: boolean; lang: string }
export const voiceId = (v: VoiceFacts) => v.voiceURI || `${v.name}|${v.lang}`;
/**
 * The device's voices as a list to choose from, sorted by language then name. A voice that is not
 * stored on the device is marked online: the browser sends the text to that voice's provider.
 */
export function voiceChoices(voices: VoiceFacts[]): VoiceChoice[] {
  const seen = new Set<string>(), out: VoiceChoice[] = [];
  for (const v of voices) {
    const id = voiceId(v);
    if (seen.has(id)) continue;
    seen.add(id);
    out.push({ id, lang: v.lang, online: v.localService === false, label: `${v.name} (${v.lang})${v.localService === false ? " | online" : ""}` });
  }
  return out.sort((a, b) => a.lang.localeCompare(b.lang, "en") || a.label.localeCompare(b.label, "en"));
}

// ---------- speech to text ----------

/** Languages offered for listening, as the tags browsers expect. */
export const LISTEN_LANGUAGES: ReadonlyArray<readonly [string, string]> = [
  ["ar-SA", "Arabic"], ["bn-BD", "Bengali"], ["zh-CN", "Chinese (Mandarin, simplified)"], ["zh-TW", "Chinese (Mandarin, traditional)"], ["cs-CZ", "Czech"], ["da-DK", "Danish"],
  ["nl-NL", "Dutch"], ["en-AU", "English (Australia)"], ["en-IN", "English (India)"], ["en-GB", "English (United Kingdom)"], ["en-US", "English (United States)"], ["fi-FI", "Finnish"],
  ["fr-FR", "French"], ["de-DE", "German"], ["el-GR", "Greek"], ["he-IL", "Hebrew"], ["hi-IN", "Hindi"], ["hu-HU", "Hungarian"], ["id-ID", "Indonesian"], ["it-IT", "Italian"],
  ["ja-JP", "Japanese"], ["ko-KR", "Korean"], ["nb-NO", "Norwegian"], ["pl-PL", "Polish"], ["pt-BR", "Portuguese (Brazil)"], ["pt-PT", "Portuguese (Portugal)"], ["ro-RO", "Romanian"],
  ["ru-RU", "Russian"], ["es-MX", "Spanish (Mexico)"], ["es-ES", "Spanish (Spain)"], ["sv-SE", "Swedish"], ["th-TH", "Thai"], ["tr-TR", "Turkish"], ["uk-UA", "Ukrainian"], ["ur-PK", "Urdu"], ["vi-VN", "Vietnamese"],
];
/** The listed language that matches the browser's own language, or US English. */
export function defaultListenLanguage(browserLanguage: string | undefined): string {
  const want = (browserLanguage ?? "").toLowerCase();
  const exact = LISTEN_LANGUAGES.find(([tag]) => tag.toLowerCase() === want);
  if (exact) return exact[0];
  const base = want.split("-")[0];
  return LISTEN_LANGUAGES.find(([tag]) => tag.toLowerCase().split("-")[0] === base && base !== "")?.[0] ?? "en-US";
}

export interface HeardResult { isFinal: boolean; transcript: string }
/**
 * Reads one update from the browser. Results before `settled` were already added to the text and are skipped,
 * so a browser that repeats an update cannot add the same words twice. Returns the newly finished words,
 * the words still being worked out, and the new `settled` count.
 */
export function takeResults(results: ArrayLike<HeardResult>, settled: number): { add: string; interim: string; settled: number } {
  const done: string[] = [], pending: string[] = [];
  let next = settled;
  for (let i = settled; i < results.length; i++) {
    const text = results[i].transcript.trim();
    if (results[i].isFinal && i === next) { if (text) done.push(text); next = i + 1; }
    else if (text) pending.push(text);
  }
  return { add: done.join(" "), interim: pending.join(" "), settled: next };
}
/** Adds newly heard words to the text as it stands now, with one space between unless a line break or space is already there. */
export function joinTranscript(existing: string, add: string): string {
  const words = add.trim();
  if (!words) return existing;
  return existing === "" || /\s$/.test(existing) ? existing + words : `${existing} ${words}`;
}

/** What went wrong, in plain words, for the error names browsers report. `fatal` means listening cannot simply be started again. */
export function listenProblem(code: string): { message: string; fatal: boolean } {
  switch (code) {
    case "not-allowed": case "service-not-allowed": return { message: "The microphone is blocked for this page. Allow it in the browser's address bar or site settings, then start again.", fatal: true };
    case "audio-capture": return { message: "No microphone was found. Connect one, or check that another app is not using it, then start again.", fatal: true };
    case "network": return { message: "The browser could not reach its speech service. Check the connection and start again.", fatal: true };
    case "language-not-supported": return { message: "This browser cannot listen in the chosen language. Pick another language.", fatal: true };
    case "no-speech": return { message: "Nothing was heard. Speak closer to the microphone.", fatal: false };
    case "aborted": return { message: "", fatal: false };
    default: return { message: "Listening stopped because of a problem in the browser's speech feature. Start again.", fatal: true };
  }
}
