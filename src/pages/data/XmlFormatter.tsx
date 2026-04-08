import { Code } from "lucide-react";
import DevToolLayout from "@/components/DevToolLayout";
const XmlFormatter = () => (<DevToolLayout title="XML Formatter" description="Format and indent XML" icon={Code} colorClass="bg-tool-dev-formatter" href="/xml-formatter" inputLabel="XML" outputLabel="Formatted" inputLanguage="html" outputLanguage="html" inputPlaceholder='<root><item><name>Test</name></item></root>' actionLabel="Format"
  process={(input) => {
    let formatted = ""; let indent = 0;
    const tags = input.replace(/>\s*</g, ">\n<").split("\n");
    tags.forEach(tag => {
      const t = tag.trim();
      if (t.startsWith("</")) indent--;
      formatted += "  ".repeat(Math.max(0, indent)) + t + "\n";
      if (t.startsWith("<") && !t.startsWith("</") && !t.startsWith("<?") && !t.endsWith("/>") && !t.includes("</")) indent++;
    });
    return formatted.trim();
  }} liveProcess />);
export default XmlFormatter;
