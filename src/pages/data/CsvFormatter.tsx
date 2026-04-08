import { AlignLeft } from "lucide-react";
import DevToolLayout from "@/components/DevToolLayout";
const CsvFormatter = () => (<DevToolLayout title="CSV Formatter" description="Format CSV into aligned columns" icon={AlignLeft} colorClass="bg-tool-dev-text" href="/csv-formatter" inputLabel="CSV" outputLabel="Formatted" inputPlaceholder="name,age,city\nAlice,30,NYC\nBob,25,LA" actionLabel="Format"
  process={(input) => {
    const rows = input.trim().split("\n").map(r => r.split(",").map(c => c.trim()));
    const cols = rows[0]?.length || 0;
    const widths = Array.from({ length: cols }, (_, i) => Math.max(...rows.map(r => (r[i] || "").length)));
    return rows.map(r => r.map((c, i) => c.padEnd(widths[i] || 0)).join(" | ")).join("\n");
  }} liveProcess />);
export default CsvFormatter;
