import { useEffect, useRef, useState } from "react";
import { Copy, Download, Mic, Square, Trash2 } from "lucide-react";
import { toast } from "sonner";
import ToolPageShell from "@/components/ToolPageShell";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { CheckOption, SelectField } from "../shared/TextOptionControls";
import { LISTEN_LANGUAGES, defaultListenLanguage, joinTranscript, listenProblem, takeResults, type HeardResult } from "../shared/speechText";
import config from "./tool.config";

/** The part of the browser's speech recognition this tool uses. */
interface Recognition {
  lang: string; continuous: boolean; interimResults: boolean;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void; stop(): void; abort(): void;
}
type RecognitionCtor = new () => Recognition;
const recognitionCtor = (): RecognitionCtor | null => {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { SpeechRecognition?: RecognitionCtor; webkitSpeechRecognition?: RecognitionCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
};

export default function SpeechToTextTool() {
  const Ctor = recognitionCtor();
  const [language, setLanguage] = useState(() => defaultListenLanguage(typeof navigator === "undefined" ? undefined : navigator.language));
  const [keepOn, setKeepOn] = useState(true);
  const [text, setText] = useState("");
  const [interim, setInterim] = useState("");
  const [listening, setListening] = useState(false);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const sessionRef = useRef<Recognition | null>(null);
  // What the user wants, as opposed to what the browser is doing: a session the browser ends after a pause is restarted while this is true.
  const wantedRef = useRef(false);
  const quickEndsRef = useRef(0);
  const keepOnRef = useRef(keepOn);
  keepOnRef.current = keepOn;

  const begin = (lang: string) => {
    if (!Ctor) return;
    const session = new Ctor();
    const startedAt = Date.now();
    let settled = 0, heardAnything = false;
    session.lang = lang; session.continuous = true; session.interimResults = true;
    session.onresult = (event) => {
      const heard: HeardResult[] = Array.from(event.results, (r) => ({ isFinal: r.isFinal, transcript: r[0]?.transcript ?? "" }));
      heardAnything = true;
      const next = takeResults(heard, settled);
      settled = next.settled;
      // Added to the text as it stands now, so corrections typed while listening are kept.
      if (next.add) setText((current) => joinTranscript(current, next.add));
      setInterim(next.interim);
    };
    session.onerror = (event) => {
      const problem = listenProblem(event.error);
      if (problem.fatal) wantedRef.current = false;
      if (problem.message) setError(problem.message);
    };
    session.onend = () => {
      if (sessionRef.current !== session) return;
      setInterim("");
      // A session that ends at once, again and again, means the browser cannot listen; stop instead of restarting forever.
      quickEndsRef.current = !heardAnything && Date.now() - startedAt < 750 ? quickEndsRef.current + 1 : 0;
      if (wantedRef.current && quickEndsRef.current >= 3) {
        wantedRef.current = false;
        setError("Listening keeps ending straight away. Check that the microphone works and that the browser may use it, then start again.");
      }
      if (wantedRef.current && keepOnRef.current) { begin(lang); return; }
      wantedRef.current = false; sessionRef.current = null;
      setListening(false); setStatus("Listening stopped.");
    };
    sessionRef.current = session;
    try { session.start(); }
    catch { wantedRef.current = false; sessionRef.current = null; setListening(false); setError("Listening could not start. Wait a moment and press Start listening again."); }
  };

  const start = () => {
    setError(""); setInterim("");
    wantedRef.current = true; quickEndsRef.current = 0;
    setListening(true); setStatus("Listening.");
    begin(language);
  };
  const stop = () => { wantedRef.current = false; sessionRef.current?.stop(); setStatus("Finishing the last words."); };

  // Leaving the page ends the session, so the microphone is never left on.
  useEffect(() => () => { wantedRef.current = false; const session = sessionRef.current; sessionRef.current = null; session?.abort(); }, []);

  const copy = async () => {
    try { await navigator.clipboard.writeText(text); toast.success("Text copied"); } catch { toast.error("Clipboard access is unavailable"); }
  };
  const download = () => {
    const url = URL.createObjectURL(new Blob([text], { type: config.output.mime }));
    const anchor = document.createElement("a");
    anchor.href = url; anchor.download = config.output.fileName; anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <ToolPageShell title={config.name} description={config.description} icon={Mic} colorClass="bg-role-text" specs={{ input: "Microphone", output: "Text" }} nextTools={config.related}>
      <div className="space-y-5 py-4">
        {!Ctor ? (
          <p role="alert" className="rounded-md border border-destructive p-3 text-sm text-foreground">This browser has no speech recognition, so dictation cannot work here. Chrome, Edge and Safari include it; Firefox does not.</p>
        ) : (
          <>
            <p role="note" className="rounded-md border border-destructive bg-destructive/10 p-3 text-sm text-foreground">
              Your browser does the recognising, and most browsers send the sound from your microphone to their maker's speech service to do it (Chrome sends it to Google). DocTools receives neither the sound nor the text.
            </p>
            <SelectField id="listen-language" label="Language you will speak" value={language} choices={LISTEN_LANGUAGES} onChange={setLanguage} />
            {listening && <p className="text-xs text-muted-foreground">A new language applies the next time you press Start listening.</p>}
            <CheckOption label="Keep listening through pauses, until I press Stop" checked={keepOn} onChange={setKeepOn} />
            <div className="flex flex-wrap gap-3">
              {!listening
                ? <Button size="lg" onClick={start}><Mic className="h-4 w-4" aria-hidden="true" /> Start listening</Button>
                : <Button size="lg" variant="destructive" onClick={stop}><Square className="h-4 w-4" aria-hidden="true" /> Stop listening</Button>}
            </div>
            <p className="sr-only" role="status">{status}</p>
            {listening && <p className="flex items-center gap-2 text-sm font-medium text-foreground"><span aria-hidden="true" className="h-2.5 w-2.5 rounded-full bg-destructive motion-safe:animate-pulse" /> Listening. The microphone is on.</p>}
            {error && <p role="alert" className="rounded-md border border-destructive p-3 text-sm text-destructive">{error}</p>}
            <div className="space-y-1">
              <Label htmlFor="listen-text">Text</Label>
              <textarea id="listen-text" rows={10} className="block w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground" placeholder="The words you speak appear here. You can edit them at any time." value={text} onChange={(event) => setText(event.target.value)} />
              <p className="min-h-5 text-sm italic text-muted-foreground" aria-label="Words still being worked out">{interim}</p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Button variant="outline" className="min-h-11" disabled={text === ""} onClick={() => void copy()}><Copy className="h-4 w-4" aria-hidden="true" /> Copy text</Button>
              <Button variant="outline" className="min-h-11" disabled={text === ""} onClick={download}><Download className="h-4 w-4" aria-hidden="true" /> Download transcript.txt</Button>
              <Button variant="ghost" className="min-h-11" disabled={text === ""} onClick={() => { setText(""); setInterim(""); }}><Trash2 className="h-4 w-4" aria-hidden="true" /> Clear</Button>
            </div>
          </>
        )}
      </div>
    </ToolPageShell>
  );
}
