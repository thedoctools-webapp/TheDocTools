import { Clock } from "lucide-react";
import DevToolLayout from "@/components/DevToolLayout";

const FIELDS = ["Minute", "Hour", "Day of Month", "Month", "Day of Week"];
const RANGES = [[0,59],[0,23],[1,31],[1,12],[0,6]];

const describePart = (part: string, idx: number): string => {
  const [min, max] = RANGES[idx];
  if (part === "*") return `every ${FIELDS[idx].toLowerCase()}`;
  if (part.startsWith("*/")) return `every ${part.slice(2)} ${FIELDS[idx].toLowerCase()}(s)`;
  if (part.includes(",")) return `at ${FIELDS[idx].toLowerCase()} ${part}`;
  if (part.includes("-")) return `from ${FIELDS[idx].toLowerCase()} ${part}`;
  const n = parseInt(part);
  if (!isNaN(n) && n >= min && n <= max) return `at ${FIELDS[idx].toLowerCase()} ${n}`;
  return `${FIELDS[idx]}: ${part}`;
};

const parse = (expr: string): string => {
  const parts = expr.trim().split(/\s+/);
  if (parts.length !== 5) throw new Error(`Cron expression must have 5 fields, got ${parts.length}`);
  const lines = parts.map((p, i) => `  ${FIELDS[i].padEnd(14)} = ${p.padEnd(10)} → ${describePart(p, i)}`);
  return `Expression: ${expr.trim()}\n\nFields:\n${lines.join("\n")}\n\nHuman: Run ${parts.map((p,i)=>describePart(p,i)).join(", ")}.`;
};

const CronExpressionParser = () => (
  <DevToolLayout
    title="Cron Expression Parser"
    description="Decode cron expressions into human-readable schedules"
    icon={Clock}
    colorClass="bg-tool-dev-web"
    href="/cron-expression-parser"
    inputLabel="Cron Expression"
    outputLabel="Schedule"
    inputPlaceholder="*/15 9-17 * * 1-5"
    actionLabel="Parse"
    process={parse}
    liveProcess
  />
);

export default CronExpressionParser;
