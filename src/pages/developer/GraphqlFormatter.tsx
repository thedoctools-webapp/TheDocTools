import { Code } from "lucide-react";
import DevToolLayout from "@/components/DevToolLayout";

const format = (src: string): string => {
  let out = "";
  let depth = 0;
  let i = 0;
  const s = src.replace(/\s+/g, " ").trim();
  while (i < s.length) {
    const c = s[i];
    if (c === "{") { out += " {\n" + "  ".repeat(++depth); i++; continue; }
    if (c === "}") { depth = Math.max(0, depth - 1); out = out.replace(/\s+$/, "") + "\n" + "  ".repeat(depth) + "}\n" + "  ".repeat(depth); i++; continue; }
    if (c === "(") {
      const close = s.indexOf(")", i);
      out += s.slice(i, close + 1);
      i = close + 1; continue;
    }
    if (c === " " && (out.endsWith("\n") || out.endsWith(" "))) { i++; continue; }
    if (c === " ") {
      // newline between fields
      out += "\n" + "  ".repeat(depth);
      i++; continue;
    }
    out += c;
    i++;
  }
  return out.split("\n").filter(l => l.trim()).join("\n");
};

const GraphqlFormatter = () => (
  <DevToolLayout
    title="GraphQL Formatter"
    description="Pretty-print GraphQL queries and schemas"
    icon={Code}
    colorClass="bg-tool-dev-formatter"
    href="/graphql-formatter"
    inputLabel="GraphQL"
    outputLabel="Formatted GraphQL"
    inputPlaceholder="query { user(id: 1) { name email posts { title } } }"
    actionLabel="Format"
    process={format}
    liveProcess
  />
);

export default GraphqlFormatter;
