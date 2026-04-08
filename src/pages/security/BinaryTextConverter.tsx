import { Binary } from "lucide-react";
import DevToolLayout from "@/components/DevToolLayout";
const BinaryTextConverter = () => (<DevToolLayout title="Binary ↔ Text Converter" description="Convert between binary and text" icon={Binary} colorClass="bg-tool-dev-encoding" href="/binary-text-converter" inputLabel="Input" outputLabel="Result" inputPlaceholder="Hello or 01001000 01100101" actionLabel="Convert"
  process={(input) => {
    const trimmed = input.trim();
    if (/^[01\s]+$/.test(trimmed)) {
      const bytes = trimmed.split(/\s+/);
      return `Decoded:\n${bytes.map(b => String.fromCharCode(parseInt(b, 2))).join("")}`;
    }
    return `Binary:\n${Array.from(new TextEncoder().encode(input)).map(b => b.toString(2).padStart(8, "0")).join(" ")}`;
  }} liveProcess />);
export default BinaryTextConverter;
