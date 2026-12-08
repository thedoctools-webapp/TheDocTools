import { Table } from "lucide-react";
import DevToolLayout from "@/components/DevToolLayout";
import { parseJsonLossless } from "@/tools/shared/jsonText";
const JsonToTable = () => (<DevToolLayout title="JSON to Table" description="Convert JSON array to readable table" icon={Table} colorClass="bg-role-dev" href="/json-to-table" inputLabel="JSON Array" outputLabel="Table" inputPlaceholder='[{"name":"Alice","age":30},{"name":"Bob","age":25}]' actionLabel="Convert"
  process={(input) => {
    const data = parseJsonLossless(input);
    if (!Array.isArray(data) || !data.length) return "Input must be a non-empty JSON array";
    const keys = Object.keys(data[0]);
    const widths = keys.map(k => Math.max(k.length, ...data.map((r: any) => String(r[k] ?? "").length)));
    const sep = widths.map(w => "─".repeat(w + 2)).join("┼");
    const header = keys.map((k, i) => ` ${k.padEnd(widths[i])} `).join("│");
    const rows = data.map((r: any) => keys.map((k, i) => ` ${String(r[k] ?? "").padEnd(widths[i])} `).join("│"));
    return `${header}\n${sep}\n${rows.join("\n")}`;
  }} />);
export default JsonToTable;
