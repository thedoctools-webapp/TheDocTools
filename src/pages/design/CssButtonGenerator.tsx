import { Zap } from "lucide-react";
import DevToolLayout from "@/components/DevToolLayout";
const CssButtonGenerator = () => (<DevToolLayout title="CSS Button Generator" description="Generate custom CSS button styles" icon={Zap} colorClass="bg-role-productivity" href="/css-button-generator" inputLabel="Button Config (color | text | radius)" outputLabel="CSS Code" inputPlaceholder="#4ecdc4 | Click Me | 8px" actionLabel="Generate"
  process={(input) => {
    const [color = "#4ecdc4", text = "Click Me", radius = "8px"] = input.split("|").map(s => s.trim());
    return `.btn {\n  display: inline-block;\n  padding: 12px 24px;\n  background: ${color};\n  color: white;\n  border: none;\n  border-radius: ${radius};\n  font-size: 16px;\n  font-weight: 600;\n  cursor: pointer;\n  transition: all 0.3s ease;\n  text-decoration: none;\n}\n\n.btn:hover {\n  background: ${color}dd;\n  transform: translateY(-2px);\n  box-shadow: 0 4px 12px ${color}40;\n}\n\n.btn:active {\n  transform: translateY(0);\n}\n\n<!-- HTML -->\n<button class="btn">${text}</button>`;
  }} liveProcess />);
export default CssButtonGenerator;
