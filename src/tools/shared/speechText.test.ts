// @vitest-environment node
import { describe, expect, it } from "vitest";
import { defaultListenLanguage, joinTranscript, listenProblem, speechPlan, splitForSpeech, takeResults, voiceChoices } from "./speechText";

describe("text to speech", () => {
  it("speaks sentence by sentence and loses no words", () => {
    const text = "First sentence. Second one! A third? Yes.";
    expect(splitForSpeech(text)).toEqual(["First sentence.", "Second one!", "A third?", "Yes."]);
    const long = Array.from({ length: 120 }, (_, i) => `word${i}`).join(" ");
    const parts = splitForSpeech(long, 50);
    expect(parts.every((p) => p.length <= 50)).toBe(true);
    expect(parts.join(" ")).toBe(long);
  });
  it("splits a single over-long word instead of dropping it", () => {
    const parts = splitForSpeech("a".repeat(130), 50);
    expect(parts.map((p) => p.length)).toEqual([50, 50, 30]);
  });
  it("keeps emoji whole and handles text without spaces", () => {
    const parts = splitForSpeech("😀".repeat(30), 10);
    expect(parts).toHaveLength(3);
    expect(parts.join("")).toBe("😀".repeat(30));
  });
  it("refuses empty text and out-of-range settings", () => {
    expect(() => speechPlan({ text: "  ", rate: 1, pitch: 1 })).toThrow(/Type or paste/);
    expect(() => speechPlan({ text: "hi", rate: 3, pitch: 1 })).toThrow(/Speed: use a number from 0.5 to 2/);
    expect(() => speechPlan({ text: "hi", rate: 1, pitch: NaN })).toThrow(/Pitch/);
    expect(() => speechPlan({ text: "x".repeat(20_001), rate: 1, pitch: 1 })).toThrow(/at most 20,000/);
    expect(speechPlan({ text: "Hello there. Bye.", rate: 0.5, pitch: 2 })).toEqual({ parts: ["Hello there.", "Bye."], rate: 0.5, pitch: 2 });
  });
  it("lists voices by language and marks the ones that are not on the device", () => {
    const list = voiceChoices([
      { name: "Google UK English Female", lang: "en-GB", localService: false },
      { name: "Anna", lang: "de-DE", localService: true },
      { name: "Daniel", lang: "en-GB", localService: true },
      { name: "Daniel", lang: "en-GB", localService: true },
    ]);
    expect(list.map((v) => v.label)).toEqual(["Anna (de-DE)", "Daniel (en-GB)", "Google UK English Female (en-GB) | online"]);
    expect(list.map((v) => v.online)).toEqual([false, false, true]);
  });
});

describe("speech to text", () => {
  it("adds finished words once and shows unfinished words apart", () => {
    const first = takeResults([{ isFinal: false, transcript: "hello wor" }], 0);
    expect(first).toEqual({ add: "", interim: "hello wor", settled: 0 });
    const second = takeResults([{ isFinal: true, transcript: " hello world " }, { isFinal: false, transcript: "how are" }], first.settled);
    expect(second).toEqual({ add: "hello world", interim: "how are", settled: 1 });
    const repeat = takeResults([{ isFinal: true, transcript: "hello world" }, { isFinal: false, transcript: "how are you" }], second.settled);
    expect(repeat).toEqual({ add: "", interim: "how are you", settled: 1 });
    const last = takeResults([{ isFinal: true, transcript: "hello world" }, { isFinal: true, transcript: "how are you" }], repeat.settled);
    expect(last).toEqual({ add: "how are you", interim: "", settled: 2 });
  });
  it("joins onto the text as the user left it", () => {
    expect(joinTranscript("", "hello")).toBe("hello");
    expect(joinTranscript("Edited by hand", "more words")).toBe("Edited by hand more words");
    expect(joinTranscript("Line one\n", "line two")).toBe("Line one\nline two");
    expect(joinTranscript("kept", "  ")).toBe("kept");
  });
  it("picks a listed language for the browser's language", () => {
    expect(defaultListenLanguage("de")).toBe("de-DE");
    expect(defaultListenLanguage("en-GB")).toBe("en-GB");
    expect(defaultListenLanguage("pt")).toBe("pt-BR");
    expect(defaultListenLanguage("xx-YY")).toBe("en-US");
    expect(defaultListenLanguage(undefined)).toBe("en-US");
  });
  it("explains each browser error in plain words", () => {
    expect(listenProblem("not-allowed")).toMatchObject({ fatal: true, message: expect.stringContaining("microphone is blocked") });
    expect(listenProblem("no-speech").fatal).toBe(false);
    expect(listenProblem("aborted").message).toBe("");
    expect(listenProblem("something-new").message).toContain("Start again");
  });
});
