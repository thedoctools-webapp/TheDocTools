import { Eye } from "lucide-react";
import DevToolLayout from "@/components/DevToolLayout";
const SerpPreview = () => (
  <DevToolLayout title="SERP Preview" description="Preview how your page appears in Google search results" icon={Eye} colorClass="bg-tool-dev-web" href="/serp-preview"
    inputLabel="Page Info (title | url | description)" outputLabel="SERP Preview" inputPlaceholder="My Page Title | https://example.com | This is my page description..." actionLabel="Preview"
    process={(input) => {
      const parts = input.split("|").map(s => s.trim());
      const title = parts[0] || "Page Title";
      const url = parts[1] || "https://example.com";
      const desc = parts[2] || "Page description goes here...";
      const titleOk = title.length <= 60;
      const descOk = desc.length <= 160;
      return `📱 Google SERP Preview\n${"─".repeat(40)}\n\n${title}${titleOk ? " ✅" : ` ⚠️ (${title.length}/60 chars)`}\n${url}\n${desc}${descOk ? " ✅" : ` ⚠️ (${desc.length}/160 chars)`}\n\n${"─".repeat(40)}\nTitle: ${title.length}/60 chars ${titleOk ? "OK" : "TOO LONG"}\nDescription: ${desc.length}/160 chars ${descOk ? "OK" : "TOO LONG"}`;
    }} liveProcess />
);
export default SerpPreview;
