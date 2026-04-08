import { ArrowUpDown } from "lucide-react";
import DevToolLayout from "@/components/DevToolLayout";
const TsvConverter = () => (<DevToolLayout title="TSV ↔ CSV Converter" description="Convert between tab and comma separated values" icon={ArrowUpDown} colorClass="bg-tool-dev-text" href="/tsv-converter" inputLabel="Input (CSV or TSV)" outputLabel="Converted" inputPlaceholder="name,age,city\nAlice,30,NYC" actionLabel="Convert"
  process={(input) => {
    const hasTab = input.includes("\t");
    if (hasTab) return input.replace(/\t/g, ",") + "\n\n(Converted TSV → CSV)";
    return input.replace(/,/g, "\t") + "\n\n(Converted CSV → TSV)";
  }} liveProcess />);
export default TsvConverter;
