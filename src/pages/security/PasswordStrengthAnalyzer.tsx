import { ShieldCheck } from "lucide-react";
import DevToolLayout from "@/components/DevToolLayout";
const PasswordStrengthAnalyzer = () => (<DevToolLayout title="Password Strength Analyzer" description="Analyze password strength and get recommendations" icon={ShieldCheck} colorClass="bg-tool-dev-hash" href="/password-strength-analyzer" inputLabel="Password" outputLabel="Analysis" inputPlaceholder="Enter password..." actionLabel="Analyze"
  process={(input) => {
    if (!input) return "Enter a password to analyze";
    let score = 0; const checks: string[] = [];
    if (input.length >= 8) { score += 1; checks.push("✅ 8+ characters"); } else checks.push("❌ Less than 8 characters");
    if (input.length >= 12) { score += 1; checks.push("✅ 12+ characters"); }
    if (/[a-z]/.test(input)) { score += 1; checks.push("✅ Lowercase letters"); } else checks.push("❌ No lowercase");
    if (/[A-Z]/.test(input)) { score += 1; checks.push("✅ Uppercase letters"); } else checks.push("❌ No uppercase");
    if (/\d/.test(input)) { score += 1; checks.push("✅ Numbers"); } else checks.push("❌ No numbers");
    if (/[^a-zA-Z0-9]/.test(input)) { score += 1; checks.push("✅ Special characters"); } else checks.push("❌ No special characters");
    const common = ["password", "123456", "qwerty", "admin", "letmein"];
    if (common.includes(input.toLowerCase())) { score = 0; checks.push("❌ Common password!"); }
    const strength = score <= 2 ? "🔴 Weak" : score <= 4 ? "🟡 Fair" : "🟢 Strong";
    const entropy = Math.log2(Math.pow(input.length > 0 ? new Set(input).size : 1, input.length)).toFixed(1);
    return `Strength: ${strength} (${score}/6)\nEntropy: ~${entropy} bits\nLength: ${input.length}\n\nChecks:\n${checks.join("\n")}`;
  }} liveProcess />);
export default PasswordStrengthAnalyzer;
