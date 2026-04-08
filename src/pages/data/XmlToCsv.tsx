import { FileSpreadsheet } from "lucide-react";
import DevToolLayout from "@/components/DevToolLayout";
const XmlToCsv = () => (<DevToolLayout title="XML to CSV" description="Convert XML records to CSV" icon={FileSpreadsheet} colorClass="bg-tool-dev-json" href="/xml-to-csv" inputLabel="XML" outputLabel="CSV" inputLanguage="html" inputPlaceholder='<records><record><name>Alice</name><age>30</age></record></records>' actionLabel="Convert"
  process={(input) => {
    const parser = new DOMParser();
    const doc = parser.parseFromString(input, "text/xml");
    const records = doc.querySelectorAll("record");
    if (!records.length) return "No <record> elements found";
    const keys = new Set<string>();
    records.forEach(r => { r.childNodes.forEach(n => { if (n.nodeType === 1) keys.add((n as Element).tagName); }); });
    const headers = Array.from(keys);
    const rows = [headers.join(",")];
    records.forEach(r => { rows.push(headers.map(h => r.querySelector(h)?.textContent || "").join(",")); });
    return rows.join("\n");
  }} />);
export default XmlToCsv;
