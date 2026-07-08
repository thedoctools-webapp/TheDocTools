import { Type } from "lucide-react";
import DevToolLayout from "@/components/DevToolLayout";

const MINOR = new Set(["a", "an", "the", "and", "but", "or", "for", "nor", "on", "at", "to", "from", "by", "in", "of", "with"]);

const titleCase = (s: string) =>
  s.split(/(\s+)/).map((word, i, arr) => {
    if (/^\s+$/.test(word)) return word;
    const lower = word.toLowerCase();
    const isFirst = i === 0 || arr.slice(0, i).every(w => /^\s+$/.test(w));
    const isLast = i === arr.length - 1 || arr.slice(i + 1).every(w => /^\s+$/.test(w));
    if (!isFirst && !isLast && MINOR.has(lower)) return lower;
    return lower.charAt(0).toUpperCase() + lower.slice(1);
  }).join("");

export default function TitleCaseConverter() {
  return (
    <DevToolLayout
      title="Title Case Converter"
      description="Convert text to proper title case using AP/Chicago style rules"
      icon={Type}
      colorClass="bg-role-productivity"
      href="/title-case-converter"
      actionLabel="Convert to Title Case"
      liveProcess
      process={(s) => s.split("\n").map(titleCase).join("\n")}
    />
  );
}
