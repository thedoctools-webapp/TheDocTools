import { useEffect, useMemo, useRef, useState } from "react";
import { Pause, Play, Square, Volume2 } from "lucide-react";
import ToolPageShell from "@/components/ToolPageShell";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { NumberField, SelectField } from "../shared/TextOptionControls";
import { InvalidSpeechInput, MAX_SPEECH_CHARACTERS, speechPlan, voiceChoices, voiceId } from "../shared/speechText";
import config from "./tool.config";

type Stage = "idle" | "speaking" | "paused";
const DEFAULT_VOICE = "";

export default function TextToSpeechTool() {
  const synth = typeof window !== "undefined" && "speechSynthesis" in window && typeof SpeechSynthesisUtterance !== "undefined" ? window.speechSynthesis : null;
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [text, setText] = useState("");
  const [rate, setRate] = useState(1);
  const [pitch, setPitch] = useState(1);
  const [voice, setVoice] = useState(DEFAULT_VOICE);
  const [parts, setParts] = useState<string[]>([]);
  const [index, setIndex] = useState(0);
  const [stage, setStage] = useState<Stage>("idle");
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  // Each run gets a number; callbacks of a stopped run see a newer number and do nothing.
  const runRef = useRef(0);

  useEffect(() => {
    if (!synth) return;
    // Chrome fills its voice list a moment after the page opens and announces it with this event.
    const load = () => setVoices(synth.getVoices());
    load();
    synth.addEventListener?.("voiceschanged", load);
    return () => { synth.removeEventListener?.("voiceschanged", load); runRef.current++; synth.cancel(); };
  }, [synth]);

  const choices = useMemo(() => voiceChoices(voices), [voices]);
  const fallback = voices.find((v) => v.default);
  const chosen = voice === DEFAULT_VOICE ? undefined : voices.find((v) => voiceId(v) === voice);
  const speaksWith = chosen ?? fallback;
  const count = [...text].length;

  const speakPart = (list: string[], at: number, run: number, settings: { rate: number; pitch: number }) => {
    if (!synth || run !== runRef.current) return;
    if (at >= list.length) { setStage("idle"); setStatus("Finished reading."); return; }
    setIndex(at);
    const utterance = new SpeechSynthesisUtterance(list[at]);
    utterance.rate = settings.rate; utterance.pitch = settings.pitch;
    if (chosen) { utterance.voice = chosen; utterance.lang = chosen.lang; }
    utterance.onend = () => speakPart(list, at + 1, run, settings);
    utterance.onerror = (event) => {
      if (run !== runRef.current || event.error === "interrupted" || event.error === "canceled") return;
      runRef.current++;
      setStage("idle");
      setError(event.error === "not-allowed" ? "The browser blocked speech on this page. Press Read aloud again." : `The browser could not speak part ${at + 1} with this voice. Try another voice.`);
    };
    synth.speak(utterance);
  };

  const start = () => {
    if (!synth) return;
    setError(""); setStatus("");
    try {
      const plan = speechPlan({ text, rate, pitch });
      synth.cancel();
      const run = ++runRef.current;
      setParts(plan.parts); setStage("speaking"); setStatus(`Reading ${plan.parts.length} ${plan.parts.length === 1 ? "part" : "parts"} aloud.`);
      speakPart(plan.parts, 0, run, plan);
    } catch (e) {
      setError(e instanceof InvalidSpeechInput ? e.message : "The text could not be read aloud. Please try again.");
    }
  };
  const stop = () => { runRef.current++; synth?.cancel(); setStage("idle"); setStatus("Stopped."); };
  const pause = () => { synth?.pause(); setStage("paused"); setStatus("Paused."); };
  const resume = () => { synth?.resume(); setStage("speaking"); setStatus("Reading again."); };

  return (
    <ToolPageShell title={config.name} description={config.description} icon={Volume2} colorClass="bg-role-text" specs={{ input: "Text", output: "Spoken aloud (no file)", maxSize: `${MAX_SPEECH_CHARACTERS.toLocaleString("en-US")} characters` }} nextTools={config.related}>
      <div className="space-y-5 py-4">
        {!synth ? (
          <p role="alert" className="rounded-md border border-destructive p-3 text-sm text-foreground">This browser has no speech feature, so the text cannot be read aloud here. Current versions of Chrome, Edge, Safari and Firefox have one.</p>
        ) : (
          <>
            <p role="note" className="rounded-md border border-border bg-muted p-3 text-sm text-foreground">
              {speaksWith
                ? speaksWith.localService === false
                  ? `${speaksWith.name} is an online voice: your browser sends the text to the voice's provider to be spoken. Choose a voice not marked online to keep the text on this device.`
                  : `${speaksWith.name} is stored on this device, so the text is spoken without being sent anywhere.`
                : "The browser has not said which voice it will use. A voice marked online in the list sends the text to its provider; other voices speak on this device."}
            </p>
            <div className="space-y-1">
              <Label htmlFor="speech-text">Text to read aloud</Label>
              <textarea id="speech-text" rows={8} className="block w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground" value={text} onChange={(event) => { setText(event.target.value); setError(""); }} />
              <p className={`text-xs ${count > MAX_SPEECH_CHARACTERS ? "text-destructive" : "text-muted-foreground"}`}>{count.toLocaleString("en-US")} of {MAX_SPEECH_CHARACTERS.toLocaleString("en-US")} characters</p>
            </div>
            <div className="flex flex-wrap items-end gap-4">
              <div className="min-w-0 flex-1 basis-64">
                <SelectField id="speech-voice" label="Voice" value={voice} choices={[[DEFAULT_VOICE, fallback ? `Browser default (${fallback.name})` : "Browser default"], ...choices.map((c) => [c.id, c.label] as const)]} onChange={setVoice} />
              </div>
              <NumberField id="speech-rate" label="Speed (0.5 to 2)" value={rate} min={0.5} max={2} step={0.1} onChange={setRate} />
              <NumberField id="speech-pitch" label="Pitch (0 to 2)" value={pitch} min={0} max={2} step={0.1} onChange={setPitch} />
            </div>
            {choices.length === 0 && <p className="text-xs text-muted-foreground">Your browser has not reported any voices. Reading may still work with its default voice.</p>}
            <p className="text-xs text-muted-foreground">A new voice, speed or pitch applies the next time you press Read aloud.</p>
            <div className="flex flex-wrap gap-3">
              {stage === "idle" && <Button size="lg" onClick={start} disabled={text.trim() === ""}><Play className="h-4 w-4" aria-hidden="true" /> Read aloud</Button>}
              {stage === "speaking" && <Button size="lg" variant="outline" onClick={pause}><Pause className="h-4 w-4" aria-hidden="true" /> Pause</Button>}
              {stage === "paused" && <Button size="lg" onClick={resume}><Play className="h-4 w-4" aria-hidden="true" /> Resume</Button>}
              {stage !== "idle" && <Button size="lg" variant="outline" onClick={stop}><Square className="h-4 w-4" aria-hidden="true" /> Stop</Button>}
            </div>
            <p className="sr-only" role="status">{status}</p>
            {error && <p role="alert" className="rounded-md border border-destructive p-3 text-sm text-destructive">{error}</p>}
            {stage !== "idle" && parts.length > 0 && (
              <section aria-label="Now reading" className="space-y-1 rounded-md border border-border bg-card p-4">
                <p className="text-xs font-medium uppercase text-muted-foreground">{stage === "paused" ? "Paused at" : "Reading"} part {index + 1} of {parts.length}</p>
                <p className="text-sm text-foreground [overflow-wrap:anywhere]">{parts[index]}</p>
              </section>
            )}
          </>
        )}
      </div>
    </ToolPageShell>
  );
}
