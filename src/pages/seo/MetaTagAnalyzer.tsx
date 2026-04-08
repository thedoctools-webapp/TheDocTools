import { Search } from "lucide-react";
import DevToolLayout from "@/components/DevToolLayout";
const MetaTagAnalyzer = () => (
  <DevToolLayout title="Meta Tag Analyzer" description="Analyze HTML meta tags from a URL or paste HTML" icon={Search} colorClass="bg-tool-dev-web" href="/meta-tag-analyzer"
    inputLabel="Paste HTML" outputLabel="Meta Tags Found" inputPlaceholder="Paste HTML source code..." actionLabel="Analyze"
    process={(input) => {
      const parser = new DOMParser();
      const doc = parser.parseFromString(input, "text/html");
      const metas = doc.querySelectorAll("meta");
      const title = doc.querySelector("title")?.textContent || "N/A";
      let result = `Title: ${title}\n\n`;
      metas.forEach(m => {
        const name = m.getAttribute("name") || m.getAttribute("property") || m.getAttribute("http-equiv") || "unknown";
        const content = m.getAttribute("content") || "";
        result += `${name}: ${content}\n`;
      });
      return result || "No meta tags found";
    }} liveProcess />
);
export default MetaTagAnalyzer;
