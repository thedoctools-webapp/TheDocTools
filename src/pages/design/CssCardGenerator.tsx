import { Layers } from "lucide-react";
import DevToolLayout from "@/components/DevToolLayout";
const CssCardGenerator = () => (<DevToolLayout title="CSS Card Generator" description="Generate responsive card component CSS" icon={Layers} colorClass="bg-role-productivity" href="/css-card-generator" inputLabel="Config (shadow | radius | padding)" outputLabel="CSS Code" inputPlaceholder="medium | 12px | 24px" actionLabel="Generate"
  process={(input) => {
    const [shadow = "medium", radius = "12px", padding = "24px"] = input.split("|").map(s => s.trim());
    const shadows: Record<string, string> = { small: "0 1px 3px rgba(0,0,0,0.12)", medium: "0 4px 6px rgba(0,0,0,0.1)", large: "0 10px 25px rgba(0,0,0,0.15)" };
    return `.card {\n  background: white;\n  border-radius: ${radius};\n  padding: ${padding};\n  box-shadow: ${shadows[shadow] || shadows.medium};\n  transition: transform 0.2s, box-shadow 0.2s;\n}\n\n.card:hover {\n  transform: translateY(-4px);\n  box-shadow: ${shadows.large};\n}\n\n.card__title {\n  font-size: 1.25rem;\n  font-weight: 600;\n  margin-bottom: 8px;\n}\n\n.card__body {\n  color: #666;\n  line-height: 1.6;\n}`;
  }} />);
export default CssCardGenerator;
