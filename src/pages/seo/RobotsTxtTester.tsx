import { FileText } from "lucide-react";
import DevToolLayout from "@/components/DevToolLayout";
const RobotsTxtTester = () => (
  <DevToolLayout title="Robots.txt Tester" description="Test robots.txt rules against URL paths" icon={FileText} colorClass="bg-tool-dev-web" href="/robots-txt-tester"
    inputLabel="Robots.txt Content" outputLabel="Test Results" inputPlaceholder="User-agent: *\nDisallow: /admin\nAllow: /\n\n# Test URL (last line):\n/admin/settings" actionLabel="Test"
    process={(input) => {
      const lines = input.split("\n");
      const testUrl = lines[lines.length - 1].trim();
      const rules: { agent: string; type: string; path: string }[] = [];
      let currentAgent = "*";
      lines.slice(0, -1).forEach(line => {
        const l = line.trim();
        if (l.startsWith("User-agent:")) currentAgent = l.split(":")[1].trim();
        else if (l.startsWith("Disallow:")) rules.push({ agent: currentAgent, type: "Disallow", path: l.split(":")[1].trim() });
        else if (l.startsWith("Allow:")) rules.push({ agent: currentAgent, type: "Allow", path: l.split(":")[1].trim() });
      });
      let result = `Testing URL: ${testUrl}\n\nRules found: ${rules.length}\n\n`;
      let blocked = false;
      rules.forEach(r => {
        const matches = testUrl.startsWith(r.path);
        if (matches) { result += `${r.type === "Disallow" ? "🚫" : "✅"} ${r.type}: ${r.path} (${r.agent}) → MATCHES\n`; if (r.type === "Disallow") blocked = true; }
        else result += `  ${r.type}: ${r.path} (${r.agent})\n`;
      });
      result += `\nResult: ${blocked ? "🚫 BLOCKED" : "✅ ALLOWED"}`;
      return result;
    }} />
);
export default RobotsTxtTester;
