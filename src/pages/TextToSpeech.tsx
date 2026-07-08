import { useState } from "react";
import { Volume2 } from "lucide-react";
import ToolPageLayout from "@/components/ToolPageLayout";
import RelatedToolsGrid from "@/components/RelatedToolsGrid";
import FAQSection from "@/components/FAQSection";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import { toast } from "sonner";

const TextToSpeech = () => {
  const [text, setText] = useState("");
  const [voice, setVoice] = useState("");
  const [rate, setRate] = useState([1]);
  const [speaking, setSpeaking] = useState(false);

  const voices = typeof window !== "undefined" ? window.speechSynthesis?.getVoices() || [] : [];

  const handleSpeak = () => {
    if (!text.trim()) { toast.error("Enter some text first."); return; }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = rate[0];
    if (voice) {
      const selected = voices.find((v) => v.name === voice);
      if (selected) utterance.voice = selected;
    }
    utterance.onstart = () => setSpeaking(true);
    utterance.onend = () => setSpeaking(false);
    utterance.onerror = () => setSpeaking(false);
    window.speechSynthesis.speak(utterance);
  };

  const handleStop = () => { window.speechSynthesis.cancel(); setSpeaking(false); };

  return (
    <ToolPageLayout title="Text to Speech" description="Convert text into natural spoken audio" icon={Volume2} colorClass="bg-role-text">
      <div className="space-y-4 py-6">
        <Textarea value={text} onChange={(e) => setText(e.target.value)} placeholder="Type or paste your text here..." rows={8} className="text-sm" />
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="text-sm font-medium text-foreground">Voice</label>
            <Select value={voice} onValueChange={setVoice}>
              <SelectTrigger className="mt-1"><SelectValue placeholder="Default voice" /></SelectTrigger>
              <SelectContent>{voices.map((v) => <SelectItem key={v.name} value={v.name}>{v.name} ({v.lang})</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <div>
            <label className="text-sm font-medium text-foreground">Speed: {rate[0]}x</label>
            <Slider value={rate} onValueChange={setRate} min={0.5} max={2} step={0.1} className="mt-3" />
          </div>
        </div>
        <div className="flex gap-3">
          <Button onClick={handleSpeak} size="lg" className="flex-1" disabled={speaking}>{speaking ? "Speaking..." : "Speak"}</Button>
          {speaking && <Button onClick={handleStop} variant="outline" size="lg">Stop</Button>}
        </div>
      </div>
      <FAQSection toolName="Text to Speech" />
      <RelatedToolsGrid currentToolHref="/text-to-speech" />
    </ToolPageLayout>
  );
};

export default TextToSpeech;
