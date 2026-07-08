import { useState, useRef } from "react";
import { Mic } from "lucide-react";
import ToolPageLayout from "@/components/ToolPageLayout";
import RelatedToolsGrid from "@/components/RelatedToolsGrid";
import FAQSection from "@/components/FAQSection";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";

const SpeechToText = () => {
  const [text, setText] = useState("");
  const [listening, setListening] = useState(false);
  const recognitionRef = useRef<any>(null);

  const handleStart = () => {
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) { toast.error("Speech recognition is not supported in this browser. Try Chrome."); return; }
    const recognition = new SpeechRecognition();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = "en-US";
    let finalTranscript = text;
    recognition.onresult = (event: any) => {
      let interim = "";
      for (let i = event.resultIndex; i < event.results.length; i++) {
        if (event.results[i].isFinal) { finalTranscript += event.results[i][0].transcript + " "; }
        else { interim += event.results[i][0].transcript; }
      }
      setText(finalTranscript + interim);
    };
    recognition.onerror = () => { setListening(false); toast.error("Speech recognition error."); };
    recognition.onend = () => setListening(false);
    recognition.start();
    recognitionRef.current = recognition;
    setListening(true);
  };

  const handleStop = () => { recognitionRef.current?.stop(); setListening(false); };

  const handleCopy = () => { navigator.clipboard.writeText(text); toast.success("Copied to clipboard!"); };

  return (
    <ToolPageLayout title="Speech to Text" description="Transcribe spoken words into text" icon={Mic} colorClass="bg-role-text">
      <div className="space-y-4 py-6">
        <div className="flex gap-3">
          {!listening ? (
            <Button onClick={handleStart} size="lg" className="gap-2 flex-1"><Mic className="h-4 w-4" /> Start Listening</Button>
          ) : (
            <Button onClick={handleStop} variant="destructive" size="lg" className="gap-2 flex-1 animate-pulse"><Mic className="h-4 w-4" /> Stop Listening</Button>
          )}
          {text && <Button onClick={handleCopy} variant="outline" size="lg">Copy</Button>}
        </div>
        <Textarea value={text} onChange={(e) => setText(e.target.value)} placeholder="Transcribed text will appear here..." rows={10} className="text-sm" />
        {text && <Button variant="ghost" size="sm" onClick={() => setText("")}>Clear</Button>}
      </div>
      <FAQSection toolName="Speech to Text" />
      <RelatedToolsGrid currentToolHref="/speech-to-text" />
    </ToolPageLayout>
  );
};

export default SpeechToText;
