import { Repeat } from "lucide-react";
import DevToolLayout from "@/components/DevToolLayout";

export default function ReverseWords() {
  return (
    <DevToolLayout
      title="Reverse Words"
      description="Reverse the order of words in any text"
      icon={Repeat}
      colorClass="bg-role-productivity"
      href="/reverse-words"
      actionLabel="Reverse Words"
      liveProcess
      process={(s) => s.split(/\n/).map(line => line.split(/\s+/).reverse().join(" ")).join("\n")}
    />
  );
}
