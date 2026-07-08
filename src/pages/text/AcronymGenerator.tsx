import { Type } from "lucide-react";
import DevToolLayout from "@/components/DevToolLayout";

export default function AcronymGenerator() {
  return (
    <DevToolLayout
      title="Acronym Generator"
      description="Extract initials and acronyms from phrases"
      icon={Type}
      colorClass="bg-role-productivity"
      href="/acronym-generator"
      actionLabel="Generate Acronym"
      liveProcess
      process={(s) =>
        s.split("\n").map(line =>
          line.split(/\s+/).filter(Boolean).map(w => w[0]).join("").toUpperCase()
        ).join("\n")
      }
    />
  );
}
