import { FileText } from "lucide-react";
import DevToolLayout from "@/components/DevToolLayout";

const LogFileFormatter = () => (
  <DevToolLayout
    title="Log File Formatter"
    description="Parse and format log file entries into readable structured output"
    icon={FileText}
    colorClass="bg-tool-dev-text"
    href="/log-file-formatter"
    inputLabel="Raw Log Input"
    outputLabel="Formatted Log"
    inputPlaceholder="Paste raw log entries..."
    actionLabel="Format Logs"
    process={(input) => {
      const lines = input.split("\n").filter(l => l.trim());
      return lines.map((line, i) => {
        const ts = line.match(/\d{4}[-/]\d{2}[-/]\d{2}[\sT]\d{2}:\d{2}:\d{2}/)?.[0] || "";
        const level = line.match(/\b(ERROR|WARN|INFO|DEBUG|TRACE|FATAL)\b/i)?.[1]?.toUpperCase() || "LOG";
        const msg = line.replace(/\d{4}[-/]\d{2}[-/]\d{2}[\sT]\d{2}:\d{2}:\d{2}[.\d]*\s*/, "")
          .replace(/\b(ERROR|WARN|INFO|DEBUG|TRACE|FATAL)\b\s*/i, "").trim();
        return `[${String(i + 1).padStart(4, " ")}] ${ts ? ts + " " : ""}[${level.padEnd(5)}] ${msg}`;
      }).join("\n");
    }}
    showSizeStats
    liveProcess
  />
);

export default LogFileFormatter;
