import { useState } from "react";
import { Eye } from "lucide-react";
import ToolPageLayout from "@/components/ToolPageLayout";
import { Button } from "@/components/ui/button";
import FileUploadZone from "@/components/FileUploadZone";

const sims = [
  { id: "normal", name: "Normal Vision", pop: "92%", desc: "Baseline reference", matrix: null as null | string },
  { id: "protanopia", name: "Protanopia", pop: "1%", desc: "Red-blind, missing red cones", matrix: "0.567 0.433 0 0 0  0.558 0.442 0 0 0  0 0.242 0.758 0 0  0 0 0 1 0" },
  { id: "deuteranopia", name: "Deuteranopia", pop: "1%", desc: "Green-blind, missing green cones", matrix: "0.625 0.375 0 0 0  0.7 0.3 0 0 0  0 0.3 0.7 0 0  0 0 0 1 0" },
  { id: "tritanopia", name: "Tritanopia", pop: "<0.01%", desc: "Blue-blind", matrix: "0.95 0.05 0 0 0  0 0.433 0.567 0 0  0 0.475 0.525 0 0  0 0 0 1 0" },
  { id: "protanomaly", name: "Protanomaly", pop: "1%", desc: "Weak red", matrix: "0.817 0.183 0 0 0  0.333 0.667 0 0 0  0 0.125 0.875 0 0  0 0 0 1 0" },
  { id: "deuteranomaly", name: "Deuteranomaly", pop: "5%", desc: "Weak green", matrix: "0.8 0.2 0 0 0  0.258 0.742 0 0 0  0 0.142 0.858 0 0  0 0 0 1 0" },
  { id: "achromatopsia", name: "Achromatopsia", pop: "<0.01%", desc: "Total color blindness", matrix: "0.299 0.587 0.114 0 0  0.299 0.587 0.114 0 0  0.299 0.587 0.114 0 0  0 0 0 1 0" },
  { id: "achromatomaly", name: "Achromatomaly", pop: "<1%", desc: "Partial color blindness", matrix: "0.618 0.32 0.062 0 0  0.163 0.775 0.062 0 0  0.163 0.32 0.516 0 0  0 0 0 1 0" },
];

// The sample is drawn here, so opening the tool contacts no other site.
const SAMPLE_COLORS = ["#e11d48", "#f97316", "#facc15", "#16a34a", "#0ea5e9", "#2563eb", "#7c3aed", "#db2777", "#78350f", "#65a30d", "#0f766e", "#6b7280"];
const sample = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 180">${SAMPLE_COLORS.map((color, index) => `<rect x="${(index % 4) * 80}" y="${Math.floor(index / 4) * 60}" width="80" height="60" fill="${color}"/>`).join("")}</svg>`)}`;

const ColorBlindnessSimulator = () => {
  const [src, setSrc] = useState(sample);

  const onFile = (files: File[]) => {
    const f = files[0]; if (!f) return;
    const reader = new FileReader();
    reader.onload = (e) => setSrc(e.target?.result as string);
    reader.readAsDataURL(f);
  };

  return (
    <ToolPageLayout title="Color Blindness Simulator" description="Simulate how images appear with various color vision deficiencies" icon={Eye} colorClass="bg-role-productivity">
      <svg className="absolute w-0 h-0">
        <defs>
          {sims.filter((s) => s.matrix).map((s) => (
            <filter key={s.id} id={`cb-${s.id}`}><feColorMatrix type="matrix" values={s.matrix!} /></filter>
          ))}
        </defs>
      </svg>
      <div className="space-y-4 py-6">
        <FileUploadZone onFilesSelected={onFile} accept="image/*" />
        <Button variant="outline" size="sm" onClick={() => setSrc(sample)}>Reset to sample</Button>
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {sims.map((s) => (
            <div key={s.id} className="border rounded-lg overflow-hidden bg-card">
              <div className="aspect-video overflow-hidden bg-muted">
                <img src={src} alt={s.name} className="w-full h-full object-cover" style={s.matrix ? { filter: `url(#cb-${s.id})` } : undefined} />
              </div>
              <div className="p-3">
                <div className="font-semibold text-sm">{s.name}</div>
                <div className="text-xs text-muted-foreground">{s.pop} of population</div>
                <div className="text-xs mt-1">{s.desc}</div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </ToolPageLayout>
  );
};
export default ColorBlindnessSimulator;
