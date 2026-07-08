import { Palette } from "lucide-react";
import DevToolLayout from "@/components/DevToolLayout";
const CssGradientAnimator = () => (<DevToolLayout title="CSS Gradient Animator" description="Generate animated CSS gradients" icon={Palette} colorClass="bg-role-productivity" href="/css-gradient-animator" inputLabel="Colors (comma separated)" outputLabel="CSS Code" inputPlaceholder="#ff6b6b, #4ecdc4, #45b7d1, #96ceb4" actionLabel="Generate"
  process={(input) => {
    const colors = input.split(",").map(c => c.trim()).filter(Boolean);
    if (colors.length < 2) return "Enter at least 2 colors";
    return `@keyframes gradient {\n  0% { background-position: 0% 50%; }\n  50% { background-position: 100% 50%; }\n  100% { background-position: 0% 50%; }\n}\n\n.animated-gradient {\n  background: linear-gradient(-45deg, ${colors.join(", ")});\n  background-size: 400% 400%;\n  animation: gradient 15s ease infinite;\n}`;
  }} liveProcess />);
export default CssGradientAnimator;
