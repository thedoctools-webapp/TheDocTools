import { FileSpreadsheet } from "lucide-react";
import DevToolLayout from "@/components/DevToolLayout";
const CsvToXml = () => (<DevToolLayout title="CSV to XML" description="Convert CSV data to XML format" icon={FileSpreadsheet} colorClass="bg-tool-dev-json" href="/csv-to-xml" inputLabel="CSV" outputLabel="XML" outputLanguage="html" inputPlaceholder="name,age\nAlice,30\nBob,25" actionLabel="Convert"
  process={(input) => {
    const lines = input.trim().split("\n");
    if (lines.length < 2) return "<error>Need header + data rows</error>";
    const headers = lines[0].split(",").map(h => h.trim());
    let xml = '<?xml version="1.0"?>\n<records>\n';
    lines.slice(1).forEach(line => {
      const vals = line.split(",").map(v => v.trim());
      xml += "  <record>\n";
      headers.forEach((h, i) => { xml += `    <${h}>${vals[i] || ""}</${h}>\n`; });
      xml += "  </record>\n";
    });
    xml += "</records>";
    return xml;
  }} />);
export default CsvToXml;
