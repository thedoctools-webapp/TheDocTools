import { Repeat } from "lucide-react";
import DevToolLayout from "@/components/DevToolLayout";

const toPigLatin = (word: string) => {
  if (!/^[a-zA-Z]+$/.test(word)) return word;
  const m = word.match(/^([^aeiouAEIOU]+)(.*)$/);
  if (m) return m[2] + m[1].toLowerCase() + "ay";
  return word + "way";
};

export default function PigLatinTranslator() {
  return (
    <DevToolLayout
      title="Pig Latin Translator"
      description="Translate English text to Pig Latin"
      icon={Repeat}
      colorClass="bg-role-productivity"
      href="/pig-latin-translator"
      actionLabel="Translate"
      liveProcess
      process={(s) => s.split(/(\s+)/).map(toPigLatin).join("")}
    />
  );
}
