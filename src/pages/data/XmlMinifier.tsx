import { Minimize2 } from "lucide-react";
import DevToolLayout from "@/components/DevToolLayout";
const XmlMinifier = () => (<DevToolLayout title="XML Minifier" description="Minify XML by removing whitespace" icon={Minimize2} colorClass="bg-tool-dev-formatter" href="/xml-minifier" inputLabel="XML" outputLabel="Minified" inputLanguage="html" outputLanguage="html" inputPlaceholder="<root>\n  <item>Test</item>\n</root>" actionLabel="Minify"
  process={(input) => input.replace(/>\s+</g, "><").replace(/\n\s*/g, "").trim()} liveProcess showSizeStats />);
export default XmlMinifier;
