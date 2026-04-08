import { Binary } from "lucide-react";
import DevToolLayout from "@/components/DevToolLayout";
const HexTextConverter = () => (<DevToolLayout title="Hex ↔ Text Converter" description="Convert between hexadecimal and text" icon={Binary} colorClass="bg-tool-dev-encoding" href="/hex-text-converter" inputLabel="Input (text or hex)" outputLabel="Result" inputPlaceholder="Hello or 48656c6c6f" actionLabel="Convert"
  process={(input) => {
    if (/^[0-9a-fA-F\s]+$/.test(input.trim()) && input.trim().length % 2 === 0) {
      const hex = input.replace(/\s/g, "");
      let text = "";
      for (let i = 0; i < hex.length; i += 2) text += String.fromCharCode(parseInt(hex.substr(i, 2), 16));
      return `Decoded text:\n${text}`;
    }
    return `Hex:\n${Array.from(new TextEncoder().encode(input)).map(b => b.toString(16).padStart(2, "0")).join(" ")}`;
  }} liveProcess />);
export default HexTextConverter;
