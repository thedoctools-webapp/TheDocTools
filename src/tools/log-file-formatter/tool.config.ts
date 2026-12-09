import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Log File Formatter",
  slug: "log-file-formatter",
  category: "CSV & Data Tools",
  description: "Line up log entries into line number, time, level and message columns, and filter by level, on your device.",
  tier: "free",
  keywords: ["log", "format", "level", "error", "filter"],
  faq: [
    { q: "Is anything uploaded?", a: "No. Everything runs in your browser and nothing leaves this device." },
    { q: "Is the message text changed?", a: "No. The time and level are moved into their own columns and the rest of each line is copied exactly. Indented lines such as stack traces stay with their entry." },
    { q: "How is the level found?", a: "Only at the start of the entry, as a capital word such as ERROR or inside brackets such as [info]. A word like info inside the message is not treated as a level. WARNING is shown as WARN, ERR as ERROR and CRITICAL as FATAL." },
  ],
  howToSteps: ["Paste log lines", "Choose which levels to show", "Format, then copy or download"],
  related: ["text-column-formatter", "line-sorter", "json-validator"],
  privacy: "local",
  input: { accept: "text/plain", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 1 },
  output: { mime: "text/plain;charset=utf-8", fileName: "formatted-log.txt" },
};

export default config;
