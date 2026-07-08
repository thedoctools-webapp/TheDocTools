import { Zap } from "lucide-react";
import DevToolLayout from "@/components/DevToolLayout";
const CssLoaderGenerator = () => (<DevToolLayout title="CSS Loader Generator" description="Generate CSS loading spinner animations" icon={Zap} colorClass="bg-role-productivity" href="/css-loader-generator" inputLabel="Config (color | size | type)" outputLabel="CSS Code" inputPlaceholder="#4ecdc4 | 40px | spinner" actionLabel="Generate"
  process={(input) => {
    const [color = "#4ecdc4", size = "40px"] = input.split("|").map(s => s.trim());
    return `@keyframes spin {\n  0% { transform: rotate(0deg); }\n  100% { transform: rotate(360deg); }\n}\n\n.loader {\n  width: ${size};\n  height: ${size};\n  border: 4px solid ${color}33;\n  border-top: 4px solid ${color};\n  border-radius: 50%;\n  animation: spin 1s linear infinite;\n}\n\n/* Dots variant */\n@keyframes bounce {\n  0%, 80%, 100% { transform: scale(0); }\n  40% { transform: scale(1); }\n}\n\n.loader-dots span {\n  width: 12px;\n  height: 12px;\n  background: ${color};\n  border-radius: 50%;\n  display: inline-block;\n  animation: bounce 1.4s infinite ease-in-out both;\n}\n.loader-dots span:nth-child(1) { animation-delay: -0.32s; }\n.loader-dots span:nth-child(2) { animation-delay: -0.16s; }`;
  }} />);
export default CssLoaderGenerator;
